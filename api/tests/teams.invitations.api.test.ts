import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { SignJWT } from "jose";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";

const key = () => new TextEncoder().encode(process.env.AUTH_SECRET);
const token = (sub: string, org: string, role: string) =>
  new SignJWT({ org, role }).setProtectedHeader({ alg: "HS256" }).setSubject(sub).setExpirationTime("1h").sign(key());

let owner = "", invitee = "", stranger = "", orgA = "", orgB = "";

const addUser = async (email: string) =>
  (await pool.query("INSERT INTO users (email,password_hash,full_name) VALUES ($1,'x','U') RETURNING id", [email])).rows[0].id as string;

beforeAll(async () => {
  await pool.query("TRUNCATE audit_events, comments, attachments, tasks, milestones, projects, team_members, teams, invitations, memberships, organizations, users CASCADE");
  owner = await addUser("owner@test.dev");
  invitee = await addUser("invitee@test.dev");
  stranger = await addUser("stranger@test.dev");
  orgA = (await pool.query("INSERT INTO organizations (name,slug) VALUES ('A','org-a') RETURNING id")).rows[0].id;
  orgB = (await pool.query("INSERT INTO organizations (name,slug) VALUES ('B','org-b') RETURNING id")).rows[0].id;
  await pool.query("INSERT INTO memberships (organization_id,user_id,role) VALUES ($1,$2,'owner')", [orgA, owner]);
});
afterAll(async () => { await pool.end(); });

async function post(url: string, body: object, user = owner, org = orgA, role = "owner") {
  const tk = await token(user, org, role);
  return request(app).post(url).set("Authorization", `Bearer ${tk}`).send(body);
}

const invite = (email: string, role = "member") => post("/api/v1/invitations", { email, role });

describe("teams API", () => {
  it("401 without token", async () => {
    expect((await request(app).get("/api/v1/teams")).status).toBe(401);
  });

  it("creates a team and rejects a duplicate name", async () => {
    expect((await post("/api/v1/teams", { name: "Core" })).status).toBe(201);
    expect((await post("/api/v1/teams", { name: "Core" })).status).toBe(409);
  });

  it("400 on empty name and 403 for auditor", async () => {
    expect((await post("/api/v1/teams", { name: " " })).status).toBe(400);
    expect((await post("/api/v1/teams", { name: "X" }, owner, orgA, "auditor")).status).toBe(403);
  });

  it("only adds organization members to a team", async () => {
    const id = (await post("/api/v1/teams", { name: "Web" })).body.id;
    const url = `/api/v1/teams/${id}/members`;
    expect((await post(url, { userId: stranger })).status).toBe(400);
    expect((await post(url, { userId: owner })).status).toBe(201);
    expect((await post(url, { userId: owner })).status).toBe(409);
  });

  it("404 when another organization uses the team", async () => {
    const id = (await post("/api/v1/teams", { name: "Secret" })).body.id;
    expect((await post(`/api/v1/teams/${id}/members`, { userId: owner }, owner, orgB)).status).toBe(404);
  });
});

describe("invitations API", () => {
  it("400 on invalid email", async () => {
    expect((await invite("not-an-email")).status).toBe(400);
  });

  it("403 when a manager invites an owner", async () => {
    const r = await post("/api/v1/invitations", { email: "boss@test.dev", role: "owner" }, owner, orgA, "manager");
    expect(r.status).toBe(403);
  });

  it("rejects a second pending invitation and never lists tokens", async () => {
    expect((await invite("dup@test.dev")).status).toBe(201);
    expect((await invite("DUP@test.dev")).status).toBe(409);
    const tk = await token(owner, orgA, "owner");
    const l = await request(app).get("/api/v1/invitations").set("Authorization", `Bearer ${tk}`);
    expect(l.body.items.length).toBeGreaterThan(0);
    expect(JSON.stringify(l.body)).not.toContain("token");
  });

  it("only the invited user can accept, and only once", async () => {
    const t = (await invite("invitee@test.dev")).body.token;
    const url = "/api/v1/invitations/accept";
    expect((await post(url, { token: t }, stranger)).status).toBe(404);
    expect((await post(url, { token: t }, invitee)).status).toBe(200);
    expect((await post(url, { token: t }, invitee)).status).toBe(404);
    const m = await pool.query("SELECT role FROM memberships WHERE organization_id=$1 AND user_id=$2", [orgA, invitee]);
    expect(m.rows[0].role).toBe("member");
  });

  it("revoked invitation cannot be accepted", async () => {
    const created = (await invite("stranger@test.dev")).body;
    expect((await post(`/api/v1/invitations/${created.id}/revoke`, {}, owner, orgB)).status).toBe(404);
    expect((await post(`/api/v1/invitations/${created.id}/revoke`, {})).status).toBe(200);
    expect((await post("/api/v1/invitations/accept", { token: created.token }, stranger)).status).toBe(404);
  });
});
