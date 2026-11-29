import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";
import { buildApp, count, seedOrg, token } from "./helpers.js";

const app = buildApp();
afterAll(() => pool.end());

async function createTask(s: Awaited<ReturnType<typeof seedOrg>>) {
  const r = await request(app).post("/api/v1/tasks")
    .set("Authorization", `Bearer ${await token(s.u1, s.org)}`)
    .send({ projectId: s.project, title: "Ship it", assigneeId: s.u2 });
  expect(r.status).toBe(201);
  return r.body as { id: string; version: number };
}

describe("capstone: two users update the same task at the same time", () => {
  it("never silently overwrites: exactly one wins, the other gets 409", async () => {
    const s = await seedOrg();
    const t = await createTask(s);
    const patch = async (who: string, body: object) =>
      request(app).patch(`/api/v1/tasks/${t.id}`).set("Authorization", `Bearer ${await token(who, s.org)}`)
        .send({ version: t.version, ...body });

    const [a, b] = await Promise.all([patch(s.u2, { title: "Title by U2" }), patch(s.u3, { priority: "urgent" })]);

    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const loser = a.status === 409 ? a : b;
    expect(loser.body.error.code).toBe("VERSION_CONFLICT");

    const final = await pool.query("SELECT version, title, priority FROM tasks WHERE id=$1", [t.id]);
    expect(final.rows[0].version).toBe(2); // incremented exactly once
    // only the winner's change is present; the loser's change was NOT applied silently
    const winnerChangedTitle = a.status === 200;
    expect(final.rows[0].title).toBe(winnerChangedTitle ? "Title by U2" : "Ship it");
    expect(final.rows[0].priority).toBe(winnerChangedTitle ? "medium" : "urgent");
  });

  it("holds under 20 parallel writers: 1 success, 19 conflicts, 1 audit row, 1 outbox event", async () => {
    const s = await seedOrg();
    const t = await createTask(s);
    const auth = `Bearer ${await token(s.u3, s.org)}`;
    const res = await Promise.all(Array.from({ length: 20 }, (_, i) =>
      request(app).patch(`/api/v1/tasks/${t.id}`).set("Authorization", auth).send({ version: 1, title: `w${i}` })));

    expect(res.filter((r) => r.status === 200)).toHaveLength(1);
    expect(res.filter((r) => r.status === 409)).toHaveLength(19);
    expect(await count("SELECT count(*) n FROM audit_events WHERE entity_id=$1 AND action='task.updated'", [t.id])).toBe(1);
    expect(await count("SELECT count(*) n FROM outbox_events WHERE topic='task.updated' AND payload->>'taskId'=$1", [t.id])).toBe(1);
  });

  it("a conflicted writer reloads, retries with the new version, and history is complete and ordered", async () => {
    const s = await seedOrg();
    const t = await createTask(s);
    const auth = `Bearer ${await token(s.u2, s.org)}`;
    await request(app).patch(`/api/v1/tasks/${t.id}`).set("Authorization", auth).send({ version: 1, title: "first" }).expect(200);
    await request(app).patch(`/api/v1/tasks/${t.id}`).set("Authorization", auth).send({ version: 1, title: "stale" }).expect(409);
    const fresh = await request(app).get(`/api/v1/tasks/${t.id}`).set("Authorization", auth).expect(200);
    await request(app).patch(`/api/v1/tasks/${t.id}`).set("Authorization", auth)
      .send({ version: fresh.body.version, status: "in_progress" }).expect(200);

    const act = await request(app).get(`/api/v1/tasks/${t.id}/activity`).set("Authorization", auth).expect(200);
    const actions = act.body.items.map((i: any) => i.action).reverse();
    expect(actions).toEqual(["task.created", "task.updated", "task.updated"]);
    expect(act.body.items.map((i: any) => i.changes.version).filter(Boolean).sort()).toEqual([2, 3]);
  });

  it("a rejected (409) update leaves no audit row and no outbox event", async () => {
    const s = await seedOrg();
    const t = await createTask(s);
    const auth = `Bearer ${await token(s.u2, s.org)}`;
    await request(app).patch(`/api/v1/tasks/${t.id}`).set("Authorization", auth).send({ version: 99, title: "x" }).expect(409);
    expect(await count("SELECT count(*) n FROM audit_events WHERE entity_id=$1 AND action='task.updated'", [t.id])).toBe(0);
    expect(await count("SELECT count(*) n FROM outbox_events WHERE topic='task.updated' AND payload->>'taskId'=$1", [t.id])).toBe(0);
  });

  it("cross-tenant update is a 404 and writes nothing", async () => {
    const a = await seedOrg();
    const b = await seedOrg();
    const t = await createTask(a);
    const r = await request(app).patch(`/api/v1/tasks/${t.id}`)
      .set("Authorization", `Bearer ${await token(b.u1, b.org)}`).send({ version: 1, title: "hijack" });
    expect(r.status).toBe(404);
    expect((await pool.query("SELECT title, version FROM tasks WHERE id=$1", [t.id])).rows[0]).toEqual({ title: "Ship it", version: 1 });
  });
});
