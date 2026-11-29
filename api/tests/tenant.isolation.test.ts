import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { SignJWT } from "jose";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";

const secret = (s = process.env.AUTH_SECRET as string) => new TextEncoder().encode(s);
const token = (sub: string, org: string, role: string, opts: { secret?: string; exp?: string | number } = {}) =>
  new SignJWT({ org, role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setExpirationTime(opts.exp ?? "1h")
    .sign(secret(opts.secret));
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

let userId = "", orgA = "", orgB = "", projectA = "", projectB = "", taskA = "";

beforeAll(async () => {
  await pool.query("TRUNCATE audit_events, comments, attachments, tasks, milestones, projects, team_members, teams, invitations, memberships, organizations, users CASCADE");
  userId = (await pool.query("INSERT INTO users (email,password_hash,full_name) VALUES ('iso@test.dev','x','Iso') RETURNING id")).rows[0].id;
  orgA = (await pool.query("INSERT INTO organizations (name,slug) VALUES ('Iso A','iso-a') RETURNING id")).rows[0].id;
  orgB = (await pool.query("INSERT INTO organizations (name,slug) VALUES ('Iso B','iso-b') RETURNING id")).rows[0].id;
  projectA = (await pool.query("INSERT INTO projects (organization_id,name,created_by) VALUES ($1,'Project A',$2) RETURNING id", [orgA, userId])).rows[0].id;
  projectB = (await pool.query("INSERT INTO projects (organization_id,name,created_by) VALUES ($1,'Project B',$2) RETURNING id", [orgB, userId])).rows[0].id;
  taskA = (await pool.query("INSERT INTO tasks (organization_id,project_id,title,created_by) VALUES ($1,$2,'Secret task',$3) RETURNING id", [orgA, projectA, userId])).rows[0].id;
});
afterAll(async () => { await pool.end(); });

describe("tenant isolation: organization B cannot touch organization A", () => {
  it("cannot read a project of another org (404)", async () => {
    const tb = await token(userId, orgB, "owner");
    const r = await request(app).get(`/api/v1/projects/${projectA}`).set(auth(tb));
    expect(r.status).toBe(404);
  });

  it("cannot update a project of another org (404) and the project stays unchanged", async () => {
    const tb = await token(userId, orgB, "owner");
    const r = await request(app).patch(`/api/v1/projects/${projectA}`).set(auth(tb)).send({ name: "Hacked" });
    expect(r.status).toBe(404);
    const row = await pool.query("SELECT name FROM projects WHERE id = $1", [projectA]);
    expect(row.rows[0].name).toBe("Project A");
  });

  it("project list only contains the caller's own org", async () => {
    const tb = await token(userId, orgB, "owner");
    const r = await request(app).get("/api/v1/projects").set(auth(tb));
    expect(r.status).toBe(200);
    const ids = r.body.items.map((p: any) => p.id);
    expect(ids).toContain(projectB);
    expect(ids).not.toContain(projectA);
  });

  it("task list only contains the caller's own org", async () => {
    const tb = await token(userId, orgB, "owner");
    const r = await request(app).get("/api/v1/tasks").set(auth(tb));
    expect(r.status).toBe(200);
    expect(r.body.items.map((t: any) => t.id)).not.toContain(taskA);
  });

  it("cannot update a task of another org (404) and the task stays unchanged", async () => {
    const tb = await token(userId, orgB, "owner");
    const r = await request(app).patch(`/api/v1/tasks/${taskA}`).set(auth(tb)).send({ version: 1, title: "Hacked" });
    expect(r.status).toBe(404);
    const row = await pool.query("SELECT title, version FROM tasks WHERE id = $1", [taskA]);
    expect(row.rows[0]).toMatchObject({ title: "Secret task", version: 1 });
  });

  it("cannot read the activity history of another org's task (404)", async () => {
    const tb = await token(userId, orgB, "owner");
    const r = await request(app).get(`/api/v1/tasks/${taskA}/activity`).set(auth(tb));
    expect(r.status).toBe(404);
  });

  it("cannot create a task inside another org's project (400 INVALID_REFERENCE)", async () => {
    const tb = await token(userId, orgB, "owner");
    const r = await request(app).post("/api/v1/tasks").set(auth(tb)).send({ projectId: projectA, title: "Sneaky" });
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("INVALID_REFERENCE");
  });

  it("ignores an organizationId sent in the body: the org always comes from the token", async () => {
    const tb = await token(userId, orgB, "owner");
    const r = await request(app).post("/api/v1/tasks").set(auth(tb))
      .send({ projectId: projectB, title: "Mine", organizationId: orgA });
    expect(r.status).toBe(201);
    expect(r.body.organization_id).toBe(orgB);
  });
});

describe("roles are enforced on the server", () => {
  it("auditor can read but not write tasks", async () => {
    const ta = await token(userId, orgA, "auditor");
    expect((await request(app).get(`/api/v1/tasks/${taskA}`).set(auth(ta))).status).toBe(200);
    expect((await request(app).patch(`/api/v1/tasks/${taskA}`).set(auth(ta)).send({ version: 1, title: "x" })).status).toBe(403);
  });

  it("member cannot create or change projects", async () => {
    const tm = await token(userId, orgA, "member");
    expect((await request(app).post("/api/v1/projects").set(auth(tm)).send({ name: "Nope" })).status).toBe(403);
    expect((await request(app).patch(`/api/v1/projects/${projectA}`).set(auth(tm)).send({ name: "Nope" })).status).toBe(403);
  });

  it("manager can create a project", async () => {
    const tg = await token(userId, orgA, "manager");
    const r = await request(app).post("/api/v1/projects").set(auth(tg)).send({ name: "Allowed" });
    expect(r.status).toBe(201);
    expect(r.body.organization_id).toBe(orgA);
  });
});

describe("token integrity", () => {
  it("rejects a token signed with the wrong secret", async () => {
    const forged = await token(userId, orgA, "owner", { secret: "x".repeat(40) });
    expect((await request(app).get("/api/v1/tasks").set(auth(forged))).status).toBe(401);
  });

  it("rejects an expired token", async () => {
    const expired = await token(userId, orgA, "owner", { exp: Math.floor(Date.now() / 1000) - 60 });
    expect((await request(app).get("/api/v1/tasks").set(auth(expired))).status).toBe(401);
  });
});
