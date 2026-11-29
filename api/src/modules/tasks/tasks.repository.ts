import type { PoolClient } from "pg";
import { pool } from "../../db/pool.js";

type Db = Pick<PoolClient, "query">;

export const tasksRepo = {
  async insert(db: Db, org: string, userId: string, d: any) {
    const r = await db.query(
      `INSERT INTO tasks (organization_id, project_id, title, description, priority, assignee_id, created_by)
       VALUES ($1,$2,$3,$4,COALESCE($5::task_priority,'medium'),$6,$7) RETURNING *`,
      [org, d.projectId, d.title, d.description ?? null, d.priority ?? null, d.assigneeId ?? null, userId],
    );
    return r.rows[0];
  },
  async findById(org: string, id: string, db: Db = pool) {
    const r = await db.query(
      "SELECT * FROM tasks WHERE id=$1 AND organization_id=$2 AND deleted_at IS NULL",
      [id, org],
    );
    return r.rows[0] ?? null;
  },
  async list(org: string, limit: number, offset: number) {
    const r = await pool.query(
      "SELECT * FROM tasks WHERE organization_id=$1 AND deleted_at IS NULL ORDER BY created_at DESC, id LIMIT $2 OFFSET $3",
      [org, limit, offset],
    );
    return r.rows;
  },
  async updateVersioned(db: Db, org: string, id: string, version: number, d: any) {
    const r = await db.query(
      `UPDATE tasks SET
         title = COALESCE($4, title),
         status = COALESCE($5::task_status, status),
         priority = COALESCE($6::task_priority, priority),
         version = version + 1, updated_at = now()
       WHERE id=$1 AND organization_id=$2 AND version=$3 AND deleted_at IS NULL
       RETURNING *`,
      [id, org, version, d.title ?? null, d.status ?? null, d.priority ?? null],
    );
    return r.rows[0] ?? null;
  },
  async audit(db: Db, org: string, actor: string, id: string, action: string, changes: unknown, requestId?: string) {
    await db.query(
      `INSERT INTO audit_events (organization_id, actor_id, entity_type, entity_id, action, changes, request_id)
       VALUES ($1,$2,'task',$3,$4,$5,$6)`,
      [org, actor, id, action, JSON.stringify(changes), requestId ?? null],
    );
  },
  async activity(org: string, id: string, limit: number) {
    const r = await pool.query(
      "SELECT id, actor_id, action, changes, created_at FROM audit_events WHERE organization_id=$1 AND entity_type='task' AND entity_id=$2 ORDER BY created_at DESC LIMIT $3",
      [org, id, limit],
    );
    return r.rows;
  },
};
