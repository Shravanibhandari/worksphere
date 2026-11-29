import { pool } from "../../db/pool.js";

export const activityRepo = {
  async list(org: string, limit: number, offset: number) {
    const r = await pool.query(
      "SELECT * FROM audit_events WHERE organization_id=$1 ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3",
      [org, limit, offset],
    );
    return r.rows;
  },
};
