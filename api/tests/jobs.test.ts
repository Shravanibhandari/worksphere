import { UnrecoverableError } from "bullmq";
import { Redis } from "ioredis";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { redisUrl } from "../src/config/redis.js";
import { pool } from "../src/db/pool.js";
import { recordDeadLetter, replayFailedJob } from "../src/jobs/deadLetter.js";
import { dispatchOnce } from "../src/jobs/dispatcher.js";
import { processDueReminders, processTaskEvent, type Deps } from "../src/jobs/processors.js";
import { closeEventsQueue, getEventsQueue } from "../src/jobs/queues.js";
import { startWorker } from "../src/jobs/worker.js";
import { closePublisher } from "../src/realtime/publisher.js";
import { buildApp, count, seedOrg, sleep, token, waitFor } from "./helpers.js";

const app = buildApp();
const okDeps = (): Deps & { sent: any[] } => {
  const sent: any[] = [];
  return { sent, publish: async (_o, m) => void sent.push(m) };
};

beforeEach(async () => {
  await pool.query("TRUNCATE outbox_events, notifications, failed_jobs CASCADE");
  await getEventsQueue().obliterate({ force: true });
});
afterAll(async () => {
  await closeEventsQueue();
  await closePublisher();
  await pool.end();
});

const event = (s: Awaited<ReturnType<typeof seedOrg>>, over: object = {}) => ({
  organizationId: s.org, taskId: "11111111-1111-4111-8111-111111111111", version: 2,
  actorId: s.u1, title: "T", recipients: [s.u2, s.u3], changes: { title: "T" }, ...over,
});

describe("notification processing is idempotent", () => {
  it("same event processed 3x -> one notification per recipient", async () => {
    const s = await seedOrg();
    const d = okDeps();
    const r = [await processTaskEvent("task.updated", event(s), d), await processTaskEvent("task.updated", event(s), d), await processTaskEvent("task.updated", event(s), d)];
    expect(r.map((x) => x.created)).toEqual([2, 0, 0]);
    expect(await count("SELECT count(*) n FROM notifications")).toBe(2);
  });

  it("retry after a failure mid-job (realtime push fails) still yields exactly one row and delivers the push", async () => {
    const s = await seedOrg();
    let calls = 0; const sent: any[] = [];
    const flaky: Deps = { publish: async (_o, m) => { if (calls++ === 0) throw new Error("redis down"); sent.push(m); } };
    await expect(processTaskEvent("task.updated", event(s), flaky)).rejects.toThrow("redis down"); // attempt 1
    await processTaskEvent("task.updated", event(s), flaky);                                        // attempt 2 (retry)
    expect(await count("SELECT count(*) n FROM notifications")).toBe(2);
    expect(sent.filter((m) => m.type === "notification.created")).toHaveLength(2);
  });

  it("each new version notifies once; the actor never notifies themselves", async () => {
    const s = await seedOrg(); const d = okDeps();
    await processTaskEvent("task.updated", event(s, { version: 2, recipients: [s.u1, s.u2] }), d);
    await processTaskEvent("task.updated", event(s, { version: 3, recipients: [s.u1, s.u2] }), d);
    expect(await count("SELECT count(*) n FROM notifications WHERE user_id=$1", [s.u1])).toBe(0);
    expect(await count("SELECT count(*) n FROM notifications WHERE user_id=$1", [s.u2])).toBe(2);
  });

  it("malformed payload is non-retryable", async () => {
    await expect(processTaskEvent("task.updated", { nope: 1 }, okDeps())).rejects.toBeInstanceOf(UnrecoverableError);
  });

  it("due reminders: running the scheduler repeatedly creates one reminder per task+due date", async () => {
    const s = await seedOrg(); const d = okDeps();
    await pool.query(
      "INSERT INTO tasks (organization_id, project_id, title, assignee_id, created_by, due_date) VALUES ($1,$2,'late',$3,$4,current_date)",
      [s.org, s.project, s.u2, s.u1]);
    expect((await processDueReminders(d)).created).toBe(1);
    expect((await processDueReminders(d)).created).toBe(0);
    expect(await count("SELECT count(*) n FROM notifications WHERE type='task_due'")).toBe(1);
  });
});

describe("transactional outbox + dispatcher", () => {
  async function makeUpdate() {
    const s = await seedOrg();
    const auth = `Bearer ${await token(s.u1, s.org)}`;
    const t = (await request(app).post("/api/v1/tasks").set("Authorization", auth).send({ projectId: s.project, title: "x", assigneeId: s.u2 })).body;
    await request(app).patch(`/api/v1/tasks/${t.id}`).set("Authorization", auth).send({ version: 1, title: "y" }).expect(200);
    return { s, t };
  }

  it("API writes succeed and events are queued in the DB (API never talks to Redis)", async () => {
    await makeUpdate();
    expect(await count("SELECT count(*) n FROM outbox_events WHERE published_at IS NULL")).toBe(2); // assigned + updated
  });

  it("dispatch publishes once; a second run finds nothing", async () => {
    await makeUpdate();
    expect(await dispatchOnce()).toBe(2);
    expect(await dispatchOnce()).toBe(0);
    expect(await getEventsQueue().getJobCounts("waiting")).toMatchObject({ waiting: 2 });
  });

  it("two dispatchers at once never publish the same row twice (SKIP LOCKED)", async () => {
    for (let i = 0; i < 5; i++) await makeUpdate();
    const [a, b] = await Promise.all([dispatchOnce(4), dispatchOnce(4)]);
    expect(a + b).toBe(8);
    await dispatchOnce(100);
    expect((await getEventsQueue().getJobCounts("waiting")).waiting).toBe(10);
  });

  it("Redis failure during dispatch rolls back: nothing is marked published, next run recovers", async () => {
    await makeUpdate();
    const spy = vi.spyOn(getEventsQueue(), "add").mockRejectedValueOnce(new Error("Redis down"));
    await expect(dispatchOnce()).rejects.toThrow("Redis down");
    expect(await count("SELECT count(*) n FROM outbox_events WHERE published_at IS NULL")).toBe(2);
    spy.mockRestore();
    expect(await dispatchOnce()).toBe(2);
  });
});

describe("end-to-end with a real BullMQ worker", () => {
  it("PATCH -> outbox -> worker -> notification row + realtime push; duplicate job adds nothing", async () => {
    const s = await seedOrg();
    const sub = new Redis(redisUrl); const got: any[] = [];
    await sub.subscribe(`ws:org:${s.org}`); sub.on("message", (_c, m) => got.push(JSON.parse(m)));
    const w = await startWorker({ pollMs: 200, scheduler: false });
    try {
      const auth = `Bearer ${await token(s.u1, s.org)}`;
      const t = (await request(app).post("/api/v1/tasks").set("Authorization", auth).send({ projectId: s.project, title: "x", assigneeId: s.u2 })).body;
      await request(app).patch(`/api/v1/tasks/${t.id}`).set("Authorization", `Bearer ${await token(s.u3, s.org)}`).send({ version: 1, title: "y" }).expect(200);

      // u2 (assignee) and u1 (creator) get the update; u1 also... assigned notification only goes to u2
      await waitFor(async () => (await count("SELECT count(*) n FROM notifications")) >= 3);
      await sleep(300);
      expect(await count("SELECT count(*) n FROM notifications WHERE type='task_assigned'")).toBe(1);
      expect(await count("SELECT count(*) n FROM notifications WHERE type='task_updated'")).toBe(2);
      expect(got.some((m) => m.type === "notification.created" && m.userId === s.u2)).toBe(true);

      // Same event delivered again under a different jobId (duplicate / replay): still no extra rows.
      const ev = (await pool.query("SELECT payload FROM outbox_events WHERE topic='task.updated'")).rows[0].payload;
      await getEventsQueue().add("task.updated", { ...ev, organizationId: s.org }, { jobId: "dup-1" });
      await sleep(600);
      expect(await count("SELECT count(*) n FROM notifications WHERE type='task_updated'")).toBe(2);

      // The user-facing API only shows my own notifications (tenant + user scoped).
      const mine = await request(app).get("/api/v1/notifications").set("Authorization", `Bearer ${await token(s.u2, s.org)}`).expect(200);
      expect(mine.body.items.every((n: any) => n.entity_type === "task")).toBe(true);
      expect(mine.body.items).toHaveLength(2);
      const other = await request(app).get("/api/v1/notifications").set("Authorization", `Bearer ${await token(s.u2, (await seedOrg()).org)}`).expect(200);
      expect(other.body.items).toHaveLength(0);
    } finally {
      await w.close(); await sub.quit();
    }
  });

  it("retries, then dead-letters, then a controlled replay recovers without duplicates", async () => {
    const s = await seedOrg();
    let healthy = false; const attempts: number[] = [];
    const deps: Deps = { publish: async () => { attempts.push(Date.now()); if (!healthy) throw new Error("email provider down"); } };
    const w = await startWorker({ deps, pollMs: 100000, scheduler: false });
    try {
      await getEventsQueue().add("task.updated", event(s), { jobId: "j-dlq", attempts: 3, backoff: { type: "fixed", delay: 50 } });
      const row = await waitFor(async () => (await pool.query("SELECT * FROM failed_jobs")).rows[0]);
      expect(row.attempts).toBe(3);
      expect(row.error).toContain("email provider down");
      expect(attempts.length).toBe(3); // retried, not blindly forever
      // The DB write happened on attempt 1 and was NOT repeated by retries:
      expect(await count("SELECT count(*) n FROM notifications")).toBe(2);

      healthy = true;
      expect(await replayFailedJob(row.id)).toBe(true);
      expect(await replayFailedJob(row.id)).toBe(false); // can't replay twice
      await waitFor(async () => (await getEventsQueue().getJobCounts("completed")).completed >= 1);
      expect(await count("SELECT count(*) n FROM notifications")).toBe(2); // still no duplicates
      expect((await pool.query("SELECT replayed_at FROM failed_jobs")).rows[0].replayed_at).not.toBeNull();
    } finally {
      await w.close();
    }
  });

  it("an unrecoverable job is dead-lettered immediately, without retries", async () => {
    const w = await startWorker({ deps: okDeps(), pollMs: 100000, scheduler: false });
    try {
      await getEventsQueue().add("task.updated", { garbage: true }, { jobId: "bad-1", attempts: 5, backoff: { type: "fixed", delay: 50 } });
      const row = await waitFor(async () => (await pool.query("SELECT * FROM failed_jobs")).rows[0]);
      expect(row.attempts).toBe(1);
    } finally { await w.close(); }
  });

  it("recordDeadLetter ignores failures that will still be retried", async () => {
    const job: any = { id: "x", name: "n", data: {}, attemptsMade: 1, opts: { attempts: 5 } };
    expect(await recordDeadLetter(job, new Error("transient"))).toBe(false);
    expect(await count("SELECT count(*) n FROM failed_jobs")).toBe(0);
  });
});
