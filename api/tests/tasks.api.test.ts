import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { SignJWT } from "jose";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";

const key = () => new TextEncoder().encode(process.env.AUTH_SECRET);
const token = (sub: string, org: string, role: string) =>
  new SignJWT({ org, role }).setProtectedHeader({ alg: "HS256" }).setSubject(sub).setExpirationTime("1h").sign(key());

let userId = "", orgA = "", orgB = "", projectA = "";

beforeAll(async () => {
  await pool.query("TRUNCATE audit_events, comments, attachments, tasks, milestones, projects, team_members, teams, invitations, memberships, organizations, users CASCADE");
  userId = (await pool.query("INSERT INTO users (email,password_hash,full_name) VALUES ('t@test.dev','x','T') RETURNING id")).rows[0].id;
  orgA = (await pool.query("INSERT INTO organizations (name,slug) VALUES ('A','org-a') RETURNING id")).rows[0].id;
  orgB = (await pool.query("INSERT INTO organizations (name,slug) VALUES ('B','org-b') RETURNING id")).rows[0].id;
  projectA = (await pool.query("INSERT INTO projects (organization_id,name,created_by) VALUES ($1,'P',$2) RETURNING id", [orgA, userId])).rows[0].id;
});
afterAll(async () => { await pool.end(); });

describe("tasks API", () => {
  it("401 without token", async () => {
    const r = await request(app).get("/api/v1/tasks");
    expect(r.status).toBe(401);
  });

  it("creates a task (201) and writes an audit event", async () => {
    const tk = await token(userId, orgA, "manager");
    const r = await request(app).post("/api/v1/tasks").set("Authorization", `Bearer ${tk}`).send({ projectId: projectA, title: "First" });
    expect(r.status).toBe(201);
    expect(r.body.version).toBe(1);
    const a = await request(app).get(`/api/v1/tasks/${r.body.id}/activity`).set("Authorization", `Bearer ${tk}`);
    expect(a.body.items[0].action).toBe("task.created");
  });

  it("400 on invalid body, with request id and no stack trace", async () => {
    const tk = await token(userId, orgA, "manager");
    const r = await request(app).post("/api/v1/tasks").set("Authorization", `Bearer ${tk}`).send({ title: "" });
    expect(r.status).toBe(400);
    expect(r.body.error.requestId).toBeTruthy();
    expect(JSON.stringify(r.body)).not.toContain("at ");
  });

  it("403 for read-only auditor", async () => {
    const tk = await token(userId, orgA, "auditor");
    const r = await request(app).post("/api/v1/tasks").set("Authorization", `Bearer ${tk}`).send({ projectId: projectA, title: "X" });
    expect(r.status).toBe(403);
  });

  it("404 when another organization reads the task (tenant isolation)", async () => {
    const tkA = await token(userId, orgA, "manager");
    const created = await request(app).post("/api/v1/tasks").set("Authorization", `Bearer ${tkA}`).send({ projectId: projectA, title: "Secret" });
    const tkB = await token(userId, orgB, "manager");
    const r = await request(app).get(`/api/v1/tasks/${created.body.id}`).set("Authorization", `Bearer ${tkB}`);
    expect(r.status).toBe(404);
  });

  it("409 on stale version (no silent overwrite)", async () => {
    const tk = await token(userId, orgA, "manager");
    const c = await request(app).post("/api/v1/tasks").set("Authorization", `Bearer ${tk}`).send({ projectId: projectA, title: "Race" });
    const id = c.body.id;
    const first = await request(app).patch(`/api/v1/tasks/${id}`).set("Authorization", `Bearer ${tk}`).send({ version: 1, title: "one" });
    const second = await request(app).patch(`/api/v1/tasks/${id}`).set("Authorization", `Bearer ${tk}`).send({ version: 1, title: "two" });
    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("VERSION_CONFLICT");
  });
});