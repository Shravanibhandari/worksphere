import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";

// Requires seed data in the TEST database with SEED_PASSWORD (default ChangeMe123!).
const PASSWORD = process.env.SEED_PASSWORD ?? "ChangeMe123!";
const login = (email = "member@worksphere.test", password = PASSWORD) =>
  request(app).post("/api/v1/auth/login").send({ email, password });
const refresh = (t: string) => request(app).post("/api/v1/auth/refresh").send({ refreshToken: t });

afterAll(async () => { await pool.end(); });

describe("auth", () => {
  it("logs in and returns access + refresh tokens", async () => {
    const r = await login();
    expect(r.status).toBe(200);
    expect(r.body.accessToken).toBeTruthy();
    expect(r.body.refreshToken).toBeTruthy();
    const me = await request(app).get("/api/v1/auth/me").set("Authorization", `Bearer ${r.body.accessToken}`);
    expect(me.body.actor.role).toBe("member");
  });

  it("rejects wrong password and unknown email with the same error", async () => {
    const a = await login("member@worksphere.test", "wrong");
    const b = await login("nobody@worksphere.test", "wrong");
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
    expect((await request(app).get("/api/v1/auth/me").set("Authorization", `Bearer ${bad}`)).status).toBe(401);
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
    const globex = await pool.query("SELECT id FROM organizations WHERE slug = 'globex'");
    const r = await request(app).post("/api/v1/auth/login")
      .send({ email: "member@worksphere.test", password: PASSWORD, organizationId: globex.rows[0].id });
    expect(r.status).toBe(403);
  });
});

