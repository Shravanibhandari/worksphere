import type { PoolClient } from "pg";

type Db = Pick<PoolClient, "query">;

export const outboxRepo = {
  /** Call inside the business transaction. pg_notify is delivered only on COMMIT. */
  async add(db: Db, organizationId: string, topic: string, payload: Record<string, unknown>) {
    const r = await db.query(
      "INSERT INTO outbox_events (organization_id, topic, payload) VALUES ($1,$2,$3) RETURNING id",
      [organizationId, topic, JSON.stringify(payload)],
    );
    await db.query("SELECT pg_notify('outbox_events', $1)", [r.rows[0].id]);
    return r.rows[0].id as string;
  },
};
