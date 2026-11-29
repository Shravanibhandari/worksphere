import type { PoolClient } from "pg";
import { pool } from "../../db/pool.js";

type Q = Pick<PoolClient, "query">;

export type Membership = { organization_id: string; role: string };

export async function findUserByEmail(email: string) {
  const r = await pool.query(
    "SELECT id, password_hash, is_platform_admin FROM users WHERE email = $1",
    [email],
  );
  return r.rows[0] as { id: string; password_hash: string; is_platform_admin: boolean } | undefined;
}

export async function listMemberships(userId: string, q: Q = pool): Promise<Membership[]> {
  const r = await q.query(
    "SELECT organization_id, role FROM memberships WHERE user_id = $1 ORDER BY organization_id",
    [userId],
  );
  return r.rows;
}

export async function getMembership(userId: string, orgId: string, q: Q = pool) {
  const r = await q.query(
    "SELECT organization_id, role FROM memberships WHERE user_id = $1 AND organization_id = $2",
    [userId, orgId],
  );
  return r.rows[0] as Membership | undefined;
}

export async function getUserFlags(userId: string, q: Q = pool) {
  const r = await q.query("SELECT is_platform_admin FROM users WHERE id = $1", [userId]);
  return r.rows[0] as { is_platform_admin: boolean } | undefined;
}

export async function insertRefreshToken(
  q: Q,
  t: { familyId: string; userId: string; orgId: string | null; hash: string; expiresAt: Date },
): Promise<string> {
  const r = await q.query(
    `INSERT INTO refresh_tokens (family_id, user_id, organization_id, token_hash, expires_at)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [t.familyId, t.userId, t.orgId, t.hash, t.expiresAt],
  );
  return r.rows[0].id;
}

export async function lockRefreshToken(q: Q, hash: string) {
  const r = await q.query("SELECT * FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE", [hash]);
  return r.rows[0] as
    | {
        id: string;
        family_id: string;
        user_id: string;
        organization_id: string | null;
        expires_at: Date;
        revoked_at: Date | null;
      }
    | undefined;
}

export async function revokeToken(q: Q, id: string, replacedBy: string | null) {
  await q.query("UPDATE refresh_tokens SET revoked_at = now(), replaced_by = $2 WHERE id = $1", [id, replacedBy]);
}

export async function revokeFamily(q: Q, familyId: string) {
  await q.query("UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL", [familyId]);
}

export async function revokeAllForUser(userId: string) {
  await pool.query("UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL", [userId]);
}
