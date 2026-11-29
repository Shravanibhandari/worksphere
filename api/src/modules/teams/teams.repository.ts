import { pool } from "../../db/pool.js";

type Db = { query: (...a: any[]) => Promise<any> };

export const teamsRepo = {
  async insert(db: Db, org: string, name: string) {
    const r = await db.query("INSERT INTO teams (organization_id, name) VALUES ($1,$2) RETURNING *", [org, name]);
    return r.rows[0];
  },
  async findById(org: string, id: string) {
    const r = await pool.query("SELECT * FROM teams WHERE id=$1 AND organization_id=$2", [id, org]);
    return r.rows[0] ?? null;
  },
  async list(org: string, limit: number, offset: number) {
    const r = await pool.query(
      "SELECT * FROM teams WHERE organization_id=$1 ORDER BY name, id LIMIT $2 OFFSET $3",
      [org, limit, offset],
    );
    return r.rows;
  },
  async isOrgMember(db: Db, org: string, userId: string) {
    const r = await db.query(
      "SELECT 1 FROM memberships WHERE organization_id=$1 AND user_id=$2 FOR SHARE",
      [org, userId],
    );
    return r.rows.length > 0;
  },
  async addMember(db: Db, org: string, teamId: string, userId: string) {
    const r = await db.query(
      "INSERT INTO team_members (organization_id, team_id, user_id) VALUES ($1,$2,$3) RETURNING *",
      [org, teamId, userId],
    );
    return r.rows[0];
  },
  async listMembers(org: string, teamId: string, limit: number, offset: number) {
    const r = await pool.query(
      `SELECT u.id, u.full_name, u.email, tm.created_at
       FROM team_members tm JOIN users u ON u.id = tm.user_id
       WHERE tm.organization_id=$1 AND tm.team_id=$2
       ORDER BY tm.created_at, u.id LIMIT $3 OFFSET $4`,
      [org, teamId, limit, offset],
    );
    return r.rows;
  },
};
