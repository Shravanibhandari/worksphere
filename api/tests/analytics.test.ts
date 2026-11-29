import express from "express";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";
import { processProjectAnalytics } from "../src/jobs/analytics.js";
import { closeEventsQueue, getEventsQueue } from "../src/jobs/queues.js";
import { startWorker } from "../src/jobs/worker.js";
import { errorHandler } from "../src/middleware/errors.js";
import { requestId } from "../src/middleware/requestId.js";
import { analyticsRouter } from "../src/modules/analytics/analytics.routes.js";
import { closePublisher } from "../src/realtime/publisher.js";
import { count, seedOrg, sleep, token, waitFor } from "./helpers.js";

const app = express();
app.use(requestId);
app.use("/api/v1/analytics", analyticsRouter);
app.use(errorHandler);

beforeEach(async () => {
  await pool.query("TRUNCATE outbox_events, notifications, failed_jobs CASCADE");
  await getEventsQueue().obliterate({ force: true });
});
afterAll(async () => {
  await closeEventsQueue();
  await closePublisher();
  await pool.end();
});

type Org = Awaited<ReturnType<typeof seedOrg>>;
const addTask = (s: Org, due: number) =>
  pool.query(
    "INSERT INTO tasks (organization_id, project_id, title, created_by, due_date) VALUES ($1,$2,'T',$3,current_date + $4::int)",
    [s.org, s.project, s.u1, due],
  );
const get = async (s: Org, query = "") =>
  request(app).get(`/api/v1/analytics/projects${query}`).set("Authorization", `Bearer ${await token(s.u1, s.org)}`);

describe("project analytics job", () => {
  it("counts tasks and overdue tasks, and re-running does not duplicate rows", async () => {
    const s = await seedOrg();
    await addTask(s, -2);
    await addTask(s, 5);
    await Promise.all([processProjectAnalytics(), processProjectAnalytics()]);
    const r = await get(s);
    expect(r.status).toBe(200);
    expect(r.body.items).toHaveLength(1);
    expect(r.body.items[0]).toMatchObject({ total_tasks: 2, open_tasks: 2, overdue_tasks: 1 });
    expect(await count("SELECT count(*) n FROM project_analytics WHERE project_id=$1", [s.project])).toBe(1);
  });

  it("reports zero for a project with no tasks", async () => {
    const s = await seedOrg();
    await processProjectAnalytics();
    expect((await get(s)).body.items[0]).toMatchObject({ total_tasks: 0, open_tasks: 0, status_counts: {} });
  });

  it("rejects missing auth and invalid input, and hides other organizations", async () => {
    const a = await seedOrg();
    const b = await seedOrg();
    await processProjectAnalytics();
    expect((await request(app).get("/api/v1/analytics/projects")).status).toBe(401);
    expect((await get(a, "?projectId=nope")).status).toBe(400);
    expect((await get(b, `?projectId=${a.project}`)).body.items).toEqual([]);
  });
});

describe("worker restart", () => {
  it("finishes the in-flight job on shutdown and picks up queued work after restart", async () => {
    const s = await seedOrg();
    const event = (version: number) => ({
      organizationId: s.org, taskId: "22222222-2222-4222-8222-222222222222", version,
      actorId: s.u1, title: "T", recipients: [s.u2], changes: {},
    });
    let started = false;
    const first = await startWorker({
      deps: { publish: async () => { started = true; await sleep(300); } }, pollMs: 100000, scheduler: false,
    });
    await getEventsQueue().add("task.updated", event(2), { jobId: "restart-1" });
    await waitFor(async () => started);
    await first.close(); // shut down while the job is still running
    expect(await (await getEventsQueue().getJob("restart-1"))?.getState()).toBe("completed");

    await getEventsQueue().add("task.updated", event(3), { jobId: "restart-2" }); // queued while down
    const second = await startWorker({ deps: { publish: async () => {} }, pollMs: 100000, scheduler: false });
    try {
      await waitFor(async () => (await count("SELECT count(*) n FROM notifications")) === 2);
    } finally {
      await second.close();
    }
  });
});
