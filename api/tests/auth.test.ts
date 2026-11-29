import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";

// Self-contained: creates its own users/orgs so other test files that TRUNCATE tables cannot break it.
const PASSWORD = "AuthTest123!";
const MEMBER = "auth-member@test.dev";
let orgA = "", orgB = "", memberId = "";

const login = (email = MEMBER, password = PASSWORD, organizationId?: string) =>
  request(app).post("/api/v1/auth/login").send({ email, password, organizationId });
const refresh = (t: string) => request(app).post("/api/v1/auth/refresh").send({ refreshToken: t });
const me = (t: string) => request(app).get("/api/v1/auth/me").set("Authorization", `Bearer ${t}`);

async function upsertUser(email: string, hash: string) {
  const r = await pool.query(
    `INSERT INTO users (email, password_hash, full_name) VALUES ($1,$2,'Auth Test')
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash RETURNING id`,
    [email, hash],
  );
  return r.rows[0].id as string;
}
async function upsertOrg(slug: string) {
  const r = await pool.query(
    `INSERT INTO organizations (name, slug) VALUES ($1,$1)
     ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
    [slug],
  );
  return r.rows[0].id as string;
}
async function setRole(orgId: string, userId: string, role: string) {
  await pool.query(
    `INSERT INTO memberships (organization_id, user_id, role) VALUES ($1,$2,$3)
     ON CONFLICT (organization_id, user_id) DO UPDATE SET role = EXCLUDED.role`,
    [orgId, userId, role],
  );
}

beforeAll(async () => {
  const hash = await bcrypt.hash(PASSWORD, 4);
  memberId = await upsertUser(MEMBER, hash);
  orgA = await upsertOrg("auth-org-a");
  orgB = await upsertOrg("auth-org-b");
  await setRole(orgA, memberId, "member");
  await pool.query("DELETE FROM memberships WHERE organization_id = $1 AND user_id = $2", [orgB, memberId]);
});
afterAll(async () => { await pool.end(); });

describe("auth", () => {
  it("logs in and returns access + refresh tokens bound to the user's org and role", async () => {
    const r = await login();
    expect(r.status).toBe(200);
    expect(r.body.accessToken).toBeTruthy();
    expect(r.body.refreshToken).toBeTruthy();
    const m = await me(r.body.accessToken);
    expect(m.body.actor).toMatchObject({ userId: memberId, organizationId: orgA, role: "member" });
  });

  it("rejects wrong password and unknown email with the same error", async () => {
    const a = await login(MEMBER, "wrong");
    const b = await login("nobody@test.dev", "wrong");
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body.error.code).toBe(b.body.error.code);
  });

  it("rejects invalid input with 400", async () => {
    const r = await request(app).post("/api/v1/auth/login").send({ email: "not-an-email" });
    expect(r.status).toBe(400);
  });

  it("rejects missing, malformed and tampered tokens", async () => {
    expect((await request(app).get("/api/v1/auth/me")).status).toBe(401);
    expect((await request(app).get("/api/v1/auth/me").set("Authorization", "Bearer abc")).status).toBe(401);
    const r = await login();
    const bad = r.body.accessToken.slice(0, -2) + "xx";
    expect((await me(bad)).status).toBe(401);
  });

  it("rotates refresh tokens", async () => {
    const r = await login();
    const r2 = await refresh(r.body.refreshToken);
    expect(r2.status).toBe(200);
    expect(r2.body.refreshToken).not.toBe(r.body.refreshToken);
  });

  it("detects refresh-token reuse and revokes the whole family", async () => {
    const r = await login();
    const first = await refresh(r.body.refreshToken);
    const replay = await refresh(r.body.refreshToken);
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe("REFRESH_TOKEN_REUSED");
    expect((await refresh(first.body.refreshToken)).status).toBe(401);
  });

  it("logout revokes the session and is idempotent", async () => {
    const r = await login();
    const out = () => request(app).post("/api/v1/auth/logout").send({ refreshToken: r.body.refreshToken });
    expect((await out()).status).toBe(204);
    expect((await out()).status).toBe(204);
    expect((await refresh(r.body.refreshToken)).status).toBe(401);
  });

  it("rejects login into an organization the user does not belong to", async () => {
    expect((await login(MEMBER, PASSWORD, orgB)).status).toBe(403);
  });

  it("picks up a role change at the next refresh", async () => {
    const r = await login();
    await setRole(orgA, memberId, "auditor");
    try {
      const r2 = await refresh(r.body.refreshToken);
      expect(r2.status).toBe(200);
      expect((await me(r2.body.accessToken)).body.actor.role).toBe("auditor");
    } finally {
      await setRole(orgA, memberId, "member");
    }
  });

  it("refuses to refresh once the membership is removed", async () => {
    const r = await login();
    await pool.query("DELETE FROM memberships WHERE organization_id = $1 AND user_id = $2", [orgA, memberId]);
    try {
      expect((await refresh(r.body.refreshToken)).status).toBe(401);
    } finally {
      await setRole(orgA, memberId, "member");
    }
  });

  it("logout-all revokes every session of the user", async () => {
    const s1 = await login();
    const s2 = await login();
    const res = await request(app).post("/api/v1/auth/logout-all").set("Authorization", `Bearer ${s1.body.accessToken}`);
    expect(res.status).toBe(204);
    expect((await refresh(s1.body.refreshToken)).status).toBe(401);
    expect((await refresh(s2.body.refreshToken)).status).toBe(401);
  });
});
