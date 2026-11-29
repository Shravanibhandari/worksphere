import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { pool } from "../../db/pool.js";
import { AppError } from "../../middleware/errors.js";
import { authConfig } from "../../config/auth.js";
import * as repo from "./auth.repository.js";
import { hashToken, newRefreshToken, signAccessToken } from "./tokens.js";

// Compared against when the email is unknown, so response time doesn't reveal valid emails.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);
const INVALID = () => new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
const refreshExpiry = () => new Date(Date.now() + authConfig.refreshTtlDays * 86_400_000);

type Session = { accessToken: string; refreshToken: string; tokenType: "Bearer"; expiresIn: string };

async function issue(
  q: Parameters<typeof repo.insertRefreshToken>[0],
  userId: string,
  orgId: string,
  role: string,
  familyId: string,
): Promise<{ session: Session; id: string }> {
  const raw = newRefreshToken();
  const id = await repo.insertRefreshToken(q, {
    familyId,
    userId,
    orgId: orgId || null,
    hash: hashToken(raw),
    expiresAt: refreshExpiry(),
  });
  const accessToken = await signAccessToken(userId, orgId, role);
  return {
    id,
    session: { accessToken, refreshToken: raw, tokenType: "Bearer", expiresIn: authConfig.accessTtl },
  };
}

// Resolve the tenant + role the session is for.
async function resolveContext(userId: string, isAdmin: boolean, orgId?: string) {
  if (orgId) {
    const m = await repo.getMembership(userId, orgId);
    if (m) return { orgId: m.organization_id, role: isAdmin ? "platform_admin" : m.role };
    if (!isAdmin) throw new AppError(403, "FORBIDDEN", "Not a member of that organization");
    return { orgId, role: "platform_admin" };
  }
  const ms = await repo.listMemberships(userId);
  if (ms.length > 0) return { orgId: ms[0].organization_id, role: isAdmin ? "platform_admin" : ms[0].role };
  if (isAdmin) return { orgId: "", role: "platform_admin" };
  throw new AppError(403, "FORBIDDEN", "User has no organization membership");
}

export async function login(email: string, password: string, organizationId?: string): Promise<Session> {
  const user = await repo.findUserByEmail(email);
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !ok) throw INVALID();
  const ctx = await resolveContext(user.id, user.is_platform_admin, organizationId);
  const { session } = await issue(pool, user.id, ctx.orgId, ctx.role, randomUUID());
  return session;
}

export async function refresh(rawToken: string): Promise<Session> {
  const client = await pool.connect();
  let failure: AppError | null = null;
  try {
    await client.query("BEGIN");
    const t = await repo.lockRefreshToken(client, hashToken(rawToken));
    if (!t) {
      failure = new AppError(401, "INVALID_REFRESH_TOKEN", "Invalid refresh token");
    } else if (t.revoked_at) {
      // A rotated/revoked token was replayed: assume theft, kill the whole session family.
      await repo.revokeFamily(client, t.family_id);
      failure = new AppError(401, "REFRESH_TOKEN_REUSED", "Session revoked, please log in again");
    } else if (t.expires_at.getTime() < Date.now()) {
      failure = new AppError(401, "INVALID_REFRESH_TOKEN", "Refresh token expired");
    } else {
      // Re-read role from DB so role changes/removals take effect at next refresh.
      const flags = await repo.getUserFlags(t.user_id, client);
      const m = t.organization_id ? await repo.getMembership(t.user_id, t.organization_id, client) : undefined;
      const isAdmin = !!flags?.is_platform_admin;
      if (!flags || (!isAdmin && !m)) {
        await repo.revokeFamily(client, t.family_id);
        failure = new AppError(401, "INVALID_REFRESH_TOKEN", "Membership no longer valid");
      } else {
        const role = isAdmin ? "platform_admin" : m!.role;
        const { session, id } = await issue(client, t.user_id, t.organization_id ?? "", role, t.family_id);
        await repo.revokeToken(client, t.id, id);
        await client.query("COMMIT");
        return session;
      }
    }
    await client.query("COMMIT"); // persist family revocation (if any) before failing
  } catch (e) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
  throw failure!;
}

// Idempotent: unknown/already-revoked tokens are silently accepted.
export async function logout(rawToken: string): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const t = await repo.lockRefreshToken(client, hashToken(rawToken));
    if (t) await repo.revokeFamily(client, t.family_id);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
}

export const logoutAll = (userId: string) => repo.revokeAllForUser(userId);
