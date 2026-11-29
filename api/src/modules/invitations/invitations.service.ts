import { createHash, randomBytes } from "node:crypto";
import { AppError } from "../../middleware/errors.js";
import type { Actor } from "../../middleware/auth.js";
import { tx } from "../../db/tx.js";
import { audit } from "../../db/audit.js";
import { invitationsRepo } from "./invitations.repository.js";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

function canInvite(a: Actor) {
  if (!["owner", "manager"].includes(a.role)) throw new AppError(403, "FORBIDDEN", "Only owners and managers can manage invitations");
}

// Managers may only handle member and auditor invitations (no privilege escalation).
const managerRoles = ["member", "auditor"];

export const invitationsService = {
  async create(a: Actor, data: { email: string; role: string }, requestId?: string) {
    canInvite(a);
    if (a.role === "manager" && !managerRoles.includes(data.role)) {
      throw new AppError(403, "FORBIDDEN", "Managers can only invite members and auditors");
    }
    // Only the hash is stored. The raw token is returned once (email delivery comes later).
    const token = randomBytes(32).toString("base64url");
    try {
      const invitation = await tx(async (c) => {
        await invitationsRepo.expireOld(c, a.organizationId, data.email);
        if (await invitationsRepo.emailIsMember(c, a.organizationId, data.email)) {
          throw new AppError(409, "ALREADY_MEMBER", "This user is already a member");
        }
        const i = await invitationsRepo.insert(c, a.organizationId, data.email, data.role, hash(token), a.userId);
        await audit(c, a.organizationId, a.userId, "invitation", i.id, "invitation.created", { role: data.role }, requestId);
        return i;
      });
      return { ...invitation, token };
    } catch (e: any) {
      if (e.code === "23505") throw new AppError(409, "DUPLICATE", "A pending invitation already exists for this email");
      throw e;
    }
  },
  async list(a: Actor, limit: number, offset: number) {
    canInvite(a);
    return invitationsRepo.list(a.organizationId, limit, offset);
  },
  async revoke(a: Actor, id: string, requestId?: string) {
    canInvite(a);
    return tx(async (c) => {
      const i = await invitationsRepo.revoke(c, a.organizationId, id);
      if (!i) throw new AppError(404, "NOT_FOUND", "Pending invitation not found");
      if (a.role === "manager" && !managerRoles.includes(i.role)) {
        throw new AppError(403, "FORBIDDEN", "Managers cannot revoke this invitation");
      }
      await audit(c, a.organizationId, a.userId, "invitation", id, "invitation.revoked", {}, requestId);
      return i;
    });
  },
  async accept(userId: string, token: string, requestId?: string) {
    return tx(async (c) => {
      const i = await invitationsRepo.lockForAccept(c, hash(token), userId);
      if (!i) throw new AppError(404, "NOT_FOUND", "Invitation is invalid or expired");
      const m = await invitationsRepo.addMembership(c, i.organization_id, userId, i.role);
      if (!m) throw new AppError(409, "ALREADY_MEMBER", "You are already a member");
      await invitationsRepo.markAccepted(c, i.id);
      await audit(c, i.organization_id, userId, "invitation", i.id, "invitation.accepted", { role: i.role }, requestId);
      return { organizationId: i.organization_id, role: i.role };
    });
  },
};
