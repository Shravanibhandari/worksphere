import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";

async function reset() {
  await pool.query(
    "TRUNCATE audit_events, comments, attachments, tasks, milestones, projects, team_members, teams, invitations, memberships, organizations, users RESTART IDENTITY CASCADE",
  );
}

async function mkUser(email: string) {
  const r = await pool.query(
    "INSERT INTO users (email, password_hash, full_name) VALUES ($1, 'x', 'Test User') RETURNING id",
    [email],
  );
  return r.rows[0].id as string;
}

async function mkOrg(slug: string) {
  const r = await pool.query(
    "INSERT INTO organizations (name, slug) VALUES ($1, $1) RETURNING id",
    [slug],
  );
  return r.rows[0].id as string;
}

async function mkProject(orgId: string, userId: string) {
  const r = await pool.query(
    "INSERT INTO projects (organization_id, name, created_by) VALUES ($1, 'P', $2) RETURNING id",
    [orgId, userId],
  );
  return r.rows[0].id as string;
}

describe("data model constraints", () => {
  beforeEach(reset);
  afterAll(async () => {
    await reset();
    await pool.end();
  });

  it("inserts a valid task (success path)", async () => {
    const u = await mkUser("a@test.dev");
    const o = await mkOrg("acme");
    const p = await mkProject(o, u);
    const r = await pool.query(
      "INSERT INTO tasks (organization_id, project_id, title, created_by) VALUES ($1,$2,'T',$3) RETURNING version, status",
      [o, p, u],
    );
    expect(r.rows[0]).toEqual({ version: 1, status: "todo" });
  });

  it("rejects a duplicate membership", async () => {
    const u = await mkUser("a@test.dev");
    const o = await mkOrg("acme");
    const q = "INSERT INTO memberships (organization_id, user_id, role) VALUES ($1,$2,'member')";
    await pool.query(q, [o, u]);
    await expect(pool.query(q, [o, u])).rejects.toMatchObject({ code: "23505" });
  });

  it("rejects a task pointing at another tenant's project", async () => {
    const u = await mkUser("a@test.dev");
    const orgA = await mkOrg("org-a");
    const orgB = await mkOrg("org-b");
    const projectB = await mkProject(orgB, u);
    await expect(
      pool.query(
        "INSERT INTO tasks (organization_id, project_id, title, created_by) VALUES ($1,$2,'T',$3)",
        [orgA, projectB, u],
      ),
    ).rejects.toMatchObject({ code: "23503" });
  });

  it("rejects an invalid task status", async () => {
    const u = await mkUser("a@test.dev");
    const o = await mkOrg("acme");
    const p = await mkProject(o, u);
    await expect(
      pool.query(
        "INSERT INTO tasks (organization_id, project_id, title, status, created_by) VALUES ($1,$2,'T','bogus',$3)",
        [o, p, u],
      ),
    ).rejects.toMatchObject({ code: "22P02" });
  });

  it("allows only one pending invitation per email per org", async () => {
    const u = await mkUser("a@test.dev");
    const o = await mkOrg("acme");
    const q =
      "INSERT INTO invitations (organization_id, email, role, token_hash, invited_by, expires_at) VALUES ($1,'New@Test.dev','member',$2,$3, now() + interval '1 day')";
    await pool.query(q, [o, "h1", u]);
    await expect(pool.query(q, [o, "h2", u])).rejects.toMatchObject({ code: "23505" });
  });

  it("detects a stale task version (optimistic locking)", async () => {
    const u = await mkUser("a@test.dev");
    const o = await mkOrg("acme");
    const p = await mkProject(o, u);
    const t = await pool.query(
      "INSERT INTO tasks (organization_id, project_id, title, created_by) VALUES ($1,$2,'T',$3) RETURNING id",
      [o, p, u],
    );
    const id = t.rows[0].id;
    const upd =
      "UPDATE tasks SET title = $1, version = version + 1 WHERE id = $2 AND organization_id = $3 AND version = $4";
    const first = await pool.query(upd, ["first", id, o, 1]);
    const second = await pool.query(upd, ["second", id, o, 1]);
    expect(first.rowCount).toBe(1);
    expect(second.rowCount).toBe(0);
  });
});