import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";

const id = async (sql: string, args: unknown[]) => (await pool.query(sql, args)).rows[0].id as string;
const mkUser = (email: string) => id("INSERT INTO users (email,password_hash,full_name) VALUES ($1,'x','U') RETURNING id", [email]);
const mkOrg = (slug: string) => id("INSERT INTO organizations (name,slug) VALUES ($1,$1) RETURNING id", [slug]);
const join = (org: string, user: string) =>
  pool.query("INSERT INTO memberships (organization_id,user_id,role) VALUES ($1,$2,'member')", [org, user]);
const mkProject = (org: string, user: string) =>
  id("INSERT INTO projects (organization_id,name,created_by) VALUES ($1,'P',$2) RETURNING id", [org, user]);

const reset = () =>
  pool.query(
    "TRUNCATE processed_events, audit_events, comments, attachments, tasks, milestones, projects, team_members, teams, invitations, memberships, organizations, users CASCADE",
  );

let org = "", user = "", outsider = "", project = "", other = "";

beforeEach(async () => {
  await reset();
  org = await mkOrg("acme");
  user = await mkUser("in@test.dev");
  outsider = await mkUser("out@test.dev");
  await join(org, user);
  project = await mkProject(org, user);
  other = await mkProject(org, user);
});
afterAll(async () => {
  await reset();
  await pool.end();
});

const addTask = (extra: { assignee?: string; milestone?: string; parent?: string; project?: string } = {}) =>
  pool.query(
    `INSERT INTO tasks (organization_id,project_id,title,created_by,assignee_id,milestone_id,parent_task_id)
     VALUES ($1,$2,'T',$3,$4,$5,$6) RETURNING id`,
    [org, extra.project ?? project, user, extra.assignee ?? null, extra.milestone ?? null, extra.parent ?? null],
  );

describe("data integrity", () => {
  it("accepts a member assignee and a milestone of the same project", async () => {
    const milestone = await id("INSERT INTO milestones (organization_id,project_id,title) VALUES ($1,$2,'M') RETURNING id", [org, project]);
    await expect(addTask({ assignee: user, milestone })).resolves.toMatchObject({ rowCount: 1 });
  });

  it("rejects an assignee outside the organization", async () => {
    await expect(addTask({ assignee: outsider })).rejects.toMatchObject({ code: "23503" });
  });

  it("rejects a team member outside the organization", async () => {
    const team = await id("INSERT INTO teams (organization_id,name) VALUES ($1,'Core') RETURNING id", [org]);
    await expect(
      pool.query("INSERT INTO team_members (organization_id,team_id,user_id) VALUES ($1,$2,$3)", [org, team, outsider]),
    ).rejects.toMatchObject({ code: "23503" });
  });

  it("unassigns tasks when a membership is removed", async () => {
    const taskId = (await addTask({ assignee: user })).rows[0].id;
    await pool.query("DELETE FROM memberships WHERE organization_id=$1 AND user_id=$2", [org, user]);
    const t = await pool.query("SELECT organization_id, assignee_id FROM tasks WHERE id=$1", [taskId]);
    expect(t.rows[0]).toEqual({ organization_id: org, assignee_id: null });
  });

  it("rejects a milestone from another project", async () => {
    const milestone = await id("INSERT INTO milestones (organization_id,project_id,title) VALUES ($1,$2,'M') RETURNING id", [org, other]);
    await expect(addTask({ milestone })).rejects.toMatchObject({ code: "23503" });
  });

  it("rejects a parent task from another project", async () => {
    const parent = (await addTask({ project: other })).rows[0].id;
    await expect(addTask({ parent })).rejects.toMatchObject({ code: "23503" });
  });

  it("processes a duplicate event only once", async () => {
    const q = "INSERT INTO processed_events (idempotency_key) VALUES ($1) ON CONFLICT DO NOTHING";
    expect((await pool.query(q, ["evt-1"])).rowCount).toBe(1);
    expect((await pool.query(q, ["evt-1"])).rowCount).toBe(0);
  });

  it("rolls back the whole transaction on failure", async () => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("INSERT INTO teams (organization_id,name) VALUES ($1,'Temp')", [org]);
      await expect(
        client.query("INSERT INTO teams (organization_id,name) VALUES ($1,'Temp')", [org]),
      ).rejects.toMatchObject({ code: "23505" });
      await client.query("ROLLBACK");
    } finally {
      client.release();
    }
    expect((await pool.query("SELECT 1 FROM teams")).rowCount).toBe(0);
  });
});
