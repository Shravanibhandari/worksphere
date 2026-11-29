import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { SignJWT } from "jose";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";

const key = () => new TextEncoder().encode(process.env.AUTH_SECRET);
const token = (sub: string, org: string, role: string) =>
  new SignJWT({ org, role }).setProtectedHeader({ alg: "HS256" }).setSubject(sub).setExpirationTime("1h").sign(key());

let owner = "", member = "", orgA = "", orgB = "", taskA = "";

const addUser = async (email: string) =>
  (await pool.query("INSERT INTO users (email,password_hash,full_name) VALUES ($1,'x','U') RETURNING id", [email])).rows[0].id as string;

async function call(method: "get" | "post" | "patch" | "delete", url: string, body?: object, user = owner, org = orgA, role = "owner") {
  const tk = await token(user, org, role);
  const r = request(app)[method](url).set("Authorization", `Bearer ${tk}`);
  return body ? r.send(body) : r;
}

beforeAll(async () => {
  await pool.query("TRUNCATE audit_events, comments, attachments, tasks, milestones, projects, team_members, teams, invitations, memberships, organizations, users CASCADE");
  owner = await addUser("owner@test.dev");
  member = await addUser("member@test.dev");
  orgA = (await pool.query("INSERT INTO organizations (name,slug) VALUES ('A','org-a') RETURNING id")).rows[0].id;
  orgB = (await pool.query("INSERT INTO organizations (name,slug) VALUES ('B','org-b') RETURNING id")).rows[0].id;
  await pool.query("INSERT INTO memberships (organization_id,user_id,role) VALUES ($1,$2,'owner'),($1,$3,'member')", [orgA, owner, member]);
  const projectId = (await pool.query("INSERT INTO projects (organization_id,name,created_by) VALUES ($1,'P',$2) RETURNING id", [orgA, owner])).rows[0].id;
  taskA = (await call("post", "/api/v1/tasks", { projectId, title: "T" })).body.id;
});
afterAll(async () => { await pool.end(); });

describe("comments API", () => {
  const url = () => `/api/v1/tasks/${taskA}/comments`;

  it("401 without token", async () => {
    expect((await request(app).get(url())).status).toBe(401);
  });

  it("creates and lists a comment", async () => {
    expect((await call("post", url(), { body: "Hello" })).status).toBe(201);
    const l = await call("get", url());
    expect(l.body.items[0].body).toBe("Hello");
  });

  it("400 on empty body and 403 for auditor", async () => {
    expect((await call("post", url(), { body: " " })).status).toBe(400);
    expect((await call("post", url(), { body: "x" }, owner, orgA, "auditor")).status).toBe(403);
  });

  it("404 for another organization", async () => {
    expect((await call("get", url(), undefined, owner, orgB)).status).toBe(404);
    expect((await call("post", url(), { body: "x" }, owner, orgB)).status).toBe(404);
  });

  it("a member cannot delete another user's comment, the author can", async () => {
    const id = (await call("post", url(), { body: "Mine" })).body.id;
    expect((await call("delete", `${url()}/${id}`, undefined, member, orgA, "member")).status).toBe(403);
    expect((await call("delete", `${url()}/${id}`)).status).toBe(204);
    expect((await call("delete", `${url()}/${id}`)).status).toBe(404);
  });
});

describe("organizations API", () => {
  const base = "/api/v1/organizations";

  it("creates an organization and makes the creator owner", async () => {
    const r = await call("post", base, { name: "New", slug: "new-org" });
    expect(r.status).toBe(201);
    const m = await pool.query("SELECT role FROM memberships WHERE organization_id=$1 AND user_id=$2", [r.body.id, owner]);
    expect(m.rows[0].role).toBe("owner");
  });

  it("400 on bad slug and 409 on duplicate slug", async () => {
    expect((await call("post", base, { name: "X", slug: "Bad Slug" })).status).toBe(400);
    expect((await call("post", base, { name: "X", slug: "org-b" })).status).toBe(409);
  });

  it("returns only the current organization", async () => {
    const r = await call("get", `${base}/current`);
    expect(r.body.id).toBe(orgA);
  });

  it("403 when a member renames the organization", async () => {
    expect((await call("patch", `${base}/current`, { name: "Z" }, member, orgA, "member")).status).toBe(403);
  });

  it("protects the last owner", async () => {
    const url = `${base}/current/members/${owner}`;
    expect((await call("patch", url, { role: "member" })).status).toBe(409);
    expect((await call("delete", url)).status).toBe(409);
  });

  it("changes a role, removes a member, and 404 for another tenant", async () => {
    const url = `${base}/current/members/${member}`;
    expect((await call("delete", url, undefined, owner, orgB)).status).toBe(404);
    expect((await call("patch", url, { role: "manager" })).body.role).toBe("manager");
    expect((await call("delete", url)).status).toBe(204);
  });
});

describe("activity API", () => {
  it("lists only this organization's events", async () => {
    const r = await call("get", "/api/v1/activity");
    expect(r.status).toBe(200);
    expect(r.body.items.length).toBeGreaterThan(0);
    expect(r.body.items.every((e: { organization_id: string }) => e.organization_id === orgA)).toBe(true);
  });

  it("403 for a member", async () => {
    expect((await call("get", "/api/v1/activity", undefined, member, orgA, "member")).status).toBe(403);
  });
});
