import { pool } from "../../db/pool.js";

type Db = { query: (...a: any[]) => Promise<any> };

export const commentsRepo = {
  async taskExists(org: string, taskId: string) {
    const r = await pool.query("SELECT 1 FROM tasks WHERE id=$1 AND organization_id=$2", [taskId, org]);
    return r.rows.length > 0;
  },
  async insert(db: Db, org: string, taskId: string, authorId: string, body: string) {
    const r = await db.query(
      "INSERT INTO comments (organization_id, task_id, author_id, body) VALUES ($1,$2,$3,$4) RETURNING *",
      [org, taskId, authorId, body],
    );
    return r.rows[0];
  },
  async list(org: string, taskId: string, limit: number, offset: number) {
    const r = await pool.query(
      `SELECT * FROM comments WHERE organization_id=$1 AND task_id=$2 AND deleted_at IS NULL
       ORDER BY created_at, id LIMIT $3 OFFSET $4`,
      [org, taskId, limit, offset],
    );
    return r.rows;
  },
  async lock(db: Db, org: string, taskId: string, id: string) {
    const r = await db.query(
      "SELECT * FROM comments WHERE id=$1 AND task_id=$2 AND organization_id=$3 AND deleted_at IS NULL FOR UPDATE",
      [id, taskId, org],
    );
    return r.rows[0] ?? null;
  },
  async softDelete(db: Db, id: string) {
    await db.query("UPDATE comments SET deleted_at=now() WHERE id=$1", [id]);
  },
};
