import { pool } from "../../db/pool.js";

type Db = { query: (...a: any[]) => Promise<any> };

export const projectsRepo = {
  async insert(db: Db, org: string, userId: string, d: any) {
    const r = await db.query(
      `INSERT INTO projects (organization_id, name, description, team_id, created_by)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [org, d.name, d.description ?? null, d.teamId ?? null, userId],
    );
    return r.rows[0];
  },
  async findById(org: string, id: string) {
    const r = await pool.query(
      "SELECT * FROM projects WHERE id=$1 AND organization_id=$2 AND deleted_at IS NULL",
      [id, org],
    );
    return r.rows[0] ?? null;
  },
  async list(org: string, limit: number, offset: number) {
    const r = await pool.query(
      "SELECT * FROM projects WHERE organization_id=$1 AND deleted_at IS NULL ORDER BY created_at DESC, id LIMIT $2 OFFSET $3",
      [org, limit, offset],
    );
    return r.rows;
  },
  async update(db: Db, org: string, id: string, d: any) {
    const r = await db.query(
      `UPDATE projects SET
         name = COALESCE($3, name),
         description = COALESCE($4, description),
         status = COALESCE($5::project_status, status),
         updated_at = now()
       WHERE id=$1 AND organization_id=$2 AND deleted_at IS NULL RETURNING *`,
      [id, org, d.name ?? null, d.description ?? null, d.status ?? null],
    );
    return r.rows[0] ?? null;
  },
};