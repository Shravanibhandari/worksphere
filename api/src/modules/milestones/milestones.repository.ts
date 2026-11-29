import { pool } from "../../db/pool.js";

type Db = { query: (...a: any[]) => Promise<any> };

export const milestonesRepo = {
  async insert(db: Db, org: string, projectId: string, d: any) {
    const r = await db.query(
      `INSERT INTO milestones (organization_id, project_id, title, due_date)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [org, projectId, d.title, d.dueDate ?? null],
    );
    return r.rows[0];
  },
  async listByProject(org: string, projectId: string, limit: number, offset: number) {
    const r = await pool.query(
      `SELECT * FROM milestones WHERE organization_id=$1 AND project_id=$2
       ORDER BY due_date NULLS LAST, created_at LIMIT $3 OFFSET $4`,
      [org, projectId, limit, offset],
    );
    return r.rows;
  },
};
