import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { SignJWT } from "jose";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";

const key = () => new TextEncoder().encode(process.env.AUTH_SECRET);
const token = (sub: string, org: string, role: string) =>
  new SignJWT({ org, role }).setProtectedHeader({ alg: "HS256" }).setSubject(sub).setExpirationTime("1h").sign(key());

let userId = "", orgA = "", orgB = "";

beforeAll(async () => {
  await pool.query("TRUNCATE audit_events, comments, attachments, tasks, milestones, projects, team_members, teams, invitations, memberships, organizations, users CASCADE");
  userId = (await pool.query("INSERT INTO users (email,password_hash,full_name) VALUES ('p@test.dev','x','P') RETURNING id")).rows[0].id;
  orgA = (await pool.query("INSERT INTO organizations (name,slug) VALUES ('A','org-a') RETURNING id")).rows[0].id;
  orgB = (await pool.query("INSERT INTO organizations (name,slug) VALUES ('B','org-b') RETURNING id")).rows[0].id;
});
afterAll(async () => { await pool.end(); });

async function call(method: "get" | "post" | "patch", url: string, org = orgA, role = "manager") {
  const tk = await token(userId, org, role);
  return request(app)[method](url).set("Authorization", `Bearer ${tk}`);
}

async function send(method: "post" | "patch", url: string, body: object, org = orgA, role = "manager") {
  const tk = await token(userId, org, role);
  return request(app)[method](url).set("Authorization", `Bearer ${tk}`).send(body);
}

const newProject = async () => (await send("post", "/api/v1/projects", { name: "Apollo" })).body.id as string;

describe("projects API", () => {
  it("401 without token", async () => {
    const r = await request(app).get("/api/v1/projects");
    expect(r.status).toBe(401);
  });

  it("creates a project (201) and writes an audit event", async () => {
    const r = await send("post", "/api/v1/projects", { name: "Apollo" });
    expect(r.status).toBe(201);
    const a = await pool.query("SELECT action FROM audit_events WHERE entity_id=$1", [r.body.id]);
    expect(a.rows[0].action).toBe("project.created");
  });

  it("400 on empty name", async () => {
    const r = await send("post", "/api/v1/projects", { name: "" });
    expect(r.status).toBe(400);
  });

  it("400 on unknown team", async () => {
    const r = await send("post", "/api/v1/projects", { name: "X", teamId: "11111111-1111-4111-8111-111111111111" });
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("INVALID_REFERENCE");
  });

  it("403 for read-only auditor", async () => {
    const r = await send("post", "/api/v1/projects", { name: "X" }, orgA, "auditor");
    expect(r.status).toBe(403);
  });

  it("404 when another organization reads or updates a project", async () => {
    const id = await newProject();
    const read = await call("get", `/api/v1/projects/${id}`, orgB);
    const write = await send("patch", `/api/v1/projects/${id}`, { name: "Hacked" }, orgB);
    expect(read.status).toBe(404);
    expect(write.status).toBe(404);
  });
});

describe("milestones API", () => {
  it("creates and lists a milestone", async () => {
    const url = `/api/v1/projects/${await newProject()}/milestones`;
    const c = await send("post", url, { title: "Beta", dueDate: "2026-12-15" });
    expect(c.status).toBe(201);
    expect(c.body.due_date).toBe("2026-12-15");
    const l = await call("get", url);
    expect(l.body.items).toHaveLength(1);
  });

  it("400 on invalid date", async () => {
    const url = `/api/v1/projects/${await newProject()}/milestones`;
    const r = await send("post", url, { title: "Beta", dueDate: "2026-02-30" });
    expect(r.status).toBe(400);
  });

  it("403 for read-only auditor", async () => {
    const url = `/api/v1/projects/${await newProject()}/milestones`;
    const r = await send("post", url, { title: "Beta" }, orgA, "auditor");
    expect(r.status).toBe(403);
  });

  it("404 for another organization", async () => {
    const url = `/api/v1/projects/${await newProject()}/milestones`;
    const r = await send("post", url, { title: "Beta" }, orgB);
    expect(r.status).toBe(404);
  });
});