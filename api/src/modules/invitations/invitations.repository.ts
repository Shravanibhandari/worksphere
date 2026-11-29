import { pool } from "../../db/pool.js";

type Db = { query: (...a: any[]) => Promise<any> };

const columns = "id, organization_id, email, role, status, invited_by, expires_at, created_at";

export const invitationsRepo = {
  async expireOld(db: Db, org: string, email: string) {
    await db.query(
      "UPDATE invitations SET status='expired' WHERE organization_id=$1 AND email=$2 AND status='pending' AND expires_at <= now()",
      [org, email],
    );
  },
  async emailIsMember(db: Db, org: string, email: string) {
    const r = await db.query(
      `SELECT 1 FROM memberships m JOIN users u ON u.id = m.user_id
       WHERE m.organization_id=$1 AND u.email=$2`,
      [org, email],
    );
    return r.rows.length > 0;
  },
  async insert(db: Db, org: string, email: string, role: string, tokenHash: string, invitedBy: string) {
    const r = await db.query(
      `INSERT INTO invitations (organization_id, email, role, token_hash, invited_by, expires_at)
       VALUES ($1,$2,$3,$4,$5, now() + interval '7 days') RETURNING ${columns}`,
      [org, email, role, tokenHash, invitedBy],
    );
    return r.rows[0];
  },
  async list(org: string, limit: number, offset: number) {
    const r = await pool.query(
      `SELECT ${columns} FROM invitations WHERE organization_id=$1
       ORDER BY invitations.created_at DESC, id LIMIT $2 OFFSET $3`,
      [org, limit, offset],
    );
    return r.rows;
  },
  async revoke(db: Db, org: string, id: string) {
    const r = await db.query(
      `UPDATE invitations SET status='revoked'
       WHERE id=$1 AND organization_id=$2 AND status='pending' RETURNING ${columns}`,
      [id, org],
    );
    return r.rows[0] ?? null;
  },
  async lockForAccept(db: Db, tokenHash: string, userId: string) {
    const r = await db.query(
      `SELECT i.id, i.organization_id, i.role FROM invitations i
       JOIN users u ON u.email = i.email
       WHERE i.token_hash=$1 AND u.id=$2 AND i.status='pending' AND i.expires_at > now()
       FOR UPDATE OF i`,
      [tokenHash, userId],
    );
    return r.rows[0] ?? null;
  },
  async addMembership(db: Db, org: string, userId: string, role: string) {
    const r = await db.query(
      `INSERT INTO memberships (organization_id, user_id, role) VALUES ($1,$2,$3)
       ON CONFLICT (organization_id, user_id) DO NOTHING RETURNING *`,
      [org, userId, role],
    );
    return r.rows[0] ?? null;
  },
  async markAccepted(db: Db, id: string) {
    await db.query("UPDATE invitations SET status='accepted' WHERE id=$1", [id]);
  },
};
