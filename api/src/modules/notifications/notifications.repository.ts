import type { PoolClient } from "pg";
import { pool } from "../../db/pool.js";

type Db = Pick<PoolClient, "query">;

export type NotificationRow = {
  id: string;
  user_id: string;
  type: string;
  entity_id: string;
  payload: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
};

export const notificationsRepo = {
  /**
   * Idempotent insert: replaying the same (event, recipient) is a no-op thanks to
   * UNIQUE(dedupe_key). Returns every notification for these keys (new + existing)
   * plus how many were newly created by THIS call.
   */
  async insertMany(
    db: Db,
    o: { organizationId: string; userIds: string[]; keys: string[]; type: string; entityId: string; payload: unknown },
  ) {
    const ins = await db.query(
      `INSERT INTO notifications (organization_id, user_id, type, entity_type, entity_id, payload, dedupe_key)
       SELECT $1, t.u, $2, 'task', $3, $4::jsonb, t.k FROM unnest($5::uuid[], $6::text[]) AS t(u, k)
       ON CONFLICT (dedupe_key) DO NOTHING RETURNING id`,
      [o.organizationId, o.type, o.entityId, JSON.stringify(o.payload), o.userIds, o.keys],
    );
    const all = await db.query(
      "SELECT id, user_id, type, entity_id, payload, read_at, created_at FROM notifications WHERE dedupe_key = ANY($1)",
      [o.keys],
    );
    return { created: ins.rowCount ?? 0, rows: all.rows as NotificationRow[] };
  },

  async listForUser(org: string, userId: string, limit: number, offset: number) {
    const r = await pool.query(
      `SELECT id, type, entity_type, entity_id, payload, read_at, created_at FROM notifications
       WHERE organization_id=$1 AND user_id=$2 ORDER BY created_at DESC, id LIMIT $3 OFFSET $4`,
      [org, userId, limit, offset],
    );
    return r.rows;
  },

  async markRead(org: string, userId: string, id: string) {
    const r = await pool.query(
      `UPDATE notifications SET read_at = COALESCE(read_at, now())
       WHERE id=$1 AND organization_id=$2 AND user_id=$3 RETURNING id, read_at`,
      [id, org, userId],
    );
    return r.rows[0] ?? null;
  },
};
