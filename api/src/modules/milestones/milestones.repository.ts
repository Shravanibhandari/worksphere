import { pool } from "../../db/pool.js";

type Db = { query: (...a: any[]) => Promise<any> };

const columns = "id, organization_id, project_id, title, due_date::text AS due_date, completed_at, created_at";

export const milestonesRepo = {
  async insert(db: Db, org: string, projectId: string, d: { title: string; dueDate?: string }) {
    const r = await db.query(
      `INSERT INTO milestones (organization_id, project_id, title, due_date)
       VALUES ($1,$2,$3,$4) RETURNING ${columns}`,
      [org, projectId, d.title, d.dueDate ?? null],
    );
    return r.rows[0];
  },
  async listByProject(org: string, projectId: string, limit: number, offset: number) {
    const r = await pool.query(
      `SELECT ${columns} FROM milestones
       WHERE organization_id=$1 AND project_id=$2
       ORDER BY milestones.due_date NULLS LAST, id LIMIT $3 OFFSET $4`,
      [org, projectId, limit, offset],
    );
    return r.rows;
  },
};