import { AppError } from "../../middleware/errors.js";
import type { Actor } from "../../middleware/auth.js";
import { tx } from "../../db/tx.js";
import { audit } from "../../db/audit.js";
import { organizationsRepo as repo } from "./organizations.repository.js";

function ownerOnly(a: Actor) {
  if (a.role !== "owner") throw new AppError(403, "FORBIDDEN", "Only owners can do this");
}

async function protectLastOwner(db: any, org: string, userId: string) {
  const owners = await repo.lockOwners(db, org);
  if (owners.length === 1 && owners[0] === userId) {
    throw new AppError(409, "LAST_OWNER", "An organization must keep at least one owner");
  }
}

export const organizationsService = {
  async create(userId: string, data: { name: string; slug: string }, requestId?: string) {
    try {
      return await tx(async (c) => {
        const org = await repo.insert(c, data.name, data.slug);
        await repo.addOwner(c, org.id, userId);
        await audit(c, org.id, userId, "organization", org.id, "organization.created", { name: org.name }, requestId);
        return org;
      });
    } catch (e: any) {
      if (e.code === "23505") throw new AppError(409, "DUPLICATE", "This slug is already taken");
      throw e;
    }
  },
  async current(a: Actor) {
    const org = await repo.findById(a.organizationId);
    if (!org) throw new AppError(404, "NOT_FOUND", "Organization not found");
    return org;
  },
  async rename(a: Actor, name: string, requestId?: string) {
    ownerOnly(a);
    return tx(async (c) => {
      const org = await repo.rename(c, a.organizationId, name);
      if (!org) throw new AppError(404, "NOT_FOUND", "Organization not found");
      await audit(c, a.organizationId, a.userId, "organization", org.id, "organization.updated", { name }, requestId);
      return org;
    });
  },
  listMembers(a: Actor, limit: number, offset: number) {
    return repo.listMembers(a.organizationId, limit, offset);
  },
  async changeRole(a: Actor, userId: string, role: string, requestId?: string) {
    ownerOnly(a);
    return tx(async (c) => {
      if (role !== "owner") await protectLastOwner(c, a.organizationId, userId);
      const m = await repo.updateRole(c, a.organizationId, userId, role);
      if (!m) throw new AppError(404, "NOT_FOUND", "Member not found");
      await audit(c, a.organizationId, a.userId, "membership", userId, "membership.role_changed", { role }, requestId);
      return m;
    });
  },
  async removeMember(a: Actor, userId: string, requestId?: string) {
    ownerOnly(a);
    await tx(async (c) => {
      await protectLastOwner(c, a.organizationId, userId);
      if (!(await repo.removeMember(c, a.organizationId, userId))) {
        throw new AppError(404, "NOT_FOUND", "Member not found");
      }
      await audit(c, a.organizationId, a.userId, "membership", userId, "membership.removed", {}, requestId);
    });
  },
};
