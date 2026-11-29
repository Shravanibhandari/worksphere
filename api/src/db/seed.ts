import bcrypt from "bcryptjs";
import { pool } from "./pool.js";

const password = process.env.SEED_PASSWORD ?? "ChangeMe123!";

async function user(email: string, name: string, admin = false) {
  const hash = await bcrypt.hash(password, 12);
  const r = await pool.query(
    `INSERT INTO users (email, password_hash, full_name, is_platform_admin)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
     RETURNING id`,
    [email, hash, name, admin],
  );
  return r.rows[0].id as string;
}

async function org(name: string, slug: string) {
  const r = await pool.query(
    `INSERT INTO organizations (name, slug) VALUES ($1, $2)
     ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
    [name, slug],
  );
  return r.rows[0].id as string;
}

async function member(orgId: string, userId: string, role: string) {
  await pool.query(
    `INSERT INTO memberships (organization_id, user_id, role)
     VALUES ($1, $2, $3) ON CONFLICT (organization_id, user_id) DO NOTHING`,
    [orgId, userId, role],
  );
}

async function run() {
  const admin = await user("admin@worksphere.test", "Asha Admin", true);
  const owner = await user("owner@worksphere.test", "Omar Owner");
  const manager = await user("manager@worksphere.test", "Maya Manager");
  const memberU = await user("member@worksphere.test", "Tara Member");
  const auditor = await user("auditor@worksphere.test", "Ali Auditor");
  const otherOwner = await user("owner@other.test", "Olivia Other");

  const acme = await org("Acme Corp", "acme");
  const globex = await org("Globex Inc", "globex");

  await member(acme, owner, "owner");
  await member(acme, manager, "manager");
  await member(acme, memberU, "member");
  await member(acme, auditor, "auditor");
  await member(globex, otherOwner, "owner");

  const existing = await pool.query(
    "SELECT id FROM projects WHERE organization_id = $1 AND name = $2",
    [acme, "Website Redesign"],
  );
  if (existing.rowCount === 0) {
    const p = await pool.query(
      `INSERT INTO projects (organization_id, name, status, created_by)
       VALUES ($1, 'Website Redesign', 'active', $2) RETURNING id`,
      [acme, manager],
    );
    const projectId = p.rows[0].id;
    const m = await pool.query(
      `INSERT INTO milestones (organization_id, project_id, title, due_date)
       VALUES ($1, $2, 'Design approved', CURRENT_DATE + 14) RETURNING id`,
      [acme, projectId],
    );
    for (const [title, status] of [
      ["Create wireframes", "done"],
      ["Build homepage", "in_progress"],
      ["Write launch copy", "todo"],
    ]) {
      await pool.query(
        `INSERT INTO tasks (organization_id, project_id, milestone_id, title, status, assignee_id, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [acme, projectId, m.rows[0].id, title, status, memberU, manager],
      );
    }
  }
  console.log("seed complete");
  await pool.end();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
