import { pool } from "../db/pool.js";
import { getEventsQueue } from "./queues.js";

const BATCH = 50;

/**
 * Moves committed outbox rows into BullMQ.
 *  - FOR UPDATE SKIP LOCKED: several workers can run this safely, no row is taken twice.
 *  - jobId = outbox id: re-enqueueing after a crash (enqueued but not yet marked published)
 *    is a no-op in BullMQ, and the consumer is idempotent anyway.
 *  - If Redis is down, queue.add throws -> ROLLBACK -> rows stay unpublished -> retried later.
 */
export async function dispatchOnce(batch = BATCH): Promise<number> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const { rows } = await c.query(
      `SELECT id, organization_id, topic, payload FROM outbox_events
       WHERE published_at IS NULL ORDER BY created_at LIMIT $1 FOR UPDATE SKIP LOCKED`,
      [batch],
    );
    const q = getEventsQueue();
    for (const r of rows) {
      await q.add(r.topic, { ...r.payload, organizationId: r.organization_id, outboxId: r.id }, { jobId: r.id });
    }
    if (rows.length) {
      await c.query("UPDATE outbox_events SET published_at = now() WHERE id = ANY($1)", [rows.map((r) => r.id)]);
    }
    await c.query("COMMIT");
    return rows.length;
  } catch (e) {
    await c.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    c.release();
  }
}

/** Dispatch on Postgres NOTIFY (low latency) with a polling fallback (never miss rows). */
export async function startDispatcher(pollMs = 2000) {
  let running = false;
  let again = false;
  const kick = async () => {
    if (running) return void (again = true);
    running = true;
    try {
      do {
        again = false;
        while ((await dispatchOnce()) === BATCH) { /* drain */ }
      } while (again);
    } catch (e: any) {
      console.error(JSON.stringify({ event: "dispatch_failed", message: e?.message }));
    } finally {
      running = false;
    }
  };

  const listener = await pool.connect();
  await listener.query("LISTEN outbox_events");
  listener.on("notification", () => void kick());
  const timer = setInterval(() => void kick(), pollMs);
  void kick();

  return {
    kick,
    stop: async () => {
      clearInterval(timer);
      await listener.query("UNLISTEN outbox_events").catch(() => undefined);
      listener.release();
    },
  };
}
