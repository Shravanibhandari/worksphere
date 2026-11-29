import { pool } from "../../db/pool.js";

type Db = { query: (...a: any[]) => Promise<any> };

export const organizationsRepo = {
  async insert(db: Db, name: string, slug: string) {
    const r = await db.query("INSERT INTO organizations (name, slug) VALUES ($1,$2) RETURNING *", [name, slug]);
    return r.rows[0];
  },
  async addOwner(db: Db, org: string, userId: string) {
    await db.query("INSERT INTO memberships (organization_id, user_id, role) VALUES ($1,$2,'owner')", [org, userId]);
  },
  async findById(org: string) {
    const r = await pool.query("SELECT * FROM organizations WHERE id=$1", [org]);
    return r.rows[0] ?? null;
  },
  async rename(db: Db, org: string, name: string) {
    const r = await db.query("UPDATE organizations SET name=$2 WHERE id=$1 RETURNING *", [org, name]);
    return r.rows[0] ?? null;
  },
  async listMembers(org: string, limit: number, offset: number) {
    const r = await pool.query(
      `SELECT u.id, u.full_name, u.email, m.role, m.created_at
       FROM memberships m JOIN users u ON u.id = m.user_id
       WHERE m.organization_id=$1 ORDER BY m.created_at, u.id LIMIT $2 OFFSET $3`,
      [org, limit, offset],
    );
    return r.rows;
  },
  // Locks all owner rows so two requests cannot remove the last owner at the same time.
  async lockOwners(db: Db, org: string): Promise<string[]> {
    const r = await db.query(
      "SELECT user_id FROM memberships WHERE organization_id=$1 AND role='owner' ORDER BY user_id FOR UPDATE",
      [org],
    );
    return r.rows.map((row: { user_id: string }) => row.user_id);
  },
  async updateRole(db: Db, org: string, userId: string, role: string) {
    const r = await db.query(
      "UPDATE memberships SET role=$3 WHERE organization_id=$1 AND user_id=$2 RETURNING *",
      [org, userId, role],
    );
    return r.rows[0] ?? null;
  },
  async removeMember(db: Db, org: string, userId: string) {
    await db.query("DELETE FROM team_members WHERE organization_id=$1 AND user_id=$2", [org, userId]);
    const r = await db.query(
      "DELETE FROM memberships WHERE organization_id=$1 AND user_id=$2 RETURNING *",
      [org, userId],
    );
    return r.rows[0] ?? null;
  },
};
