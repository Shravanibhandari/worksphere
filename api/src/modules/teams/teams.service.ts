import { AppError } from "../../middleware/errors.js";
import type { Actor } from "../../middleware/auth.js";
import { tx } from "../../db/tx.js";
import { audit } from "../../db/audit.js";
import { teamsRepo } from "./teams.repository.js";

function canManage(a: Actor) {
  if (!["owner", "manager"].includes(a.role)) throw new AppError(403, "FORBIDDEN", "Only owners and managers can change teams");
}

async function requireTeam(a: Actor, teamId: string) {
  if (!(await teamsRepo.findById(a.organizationId, teamId))) throw new AppError(404, "NOT_FOUND", "Team not found");
}

export const teamsService = {
  async create(a: Actor, name: string, requestId?: string) {
    canManage(a);
    try {
      return await tx(async (c) => {
        const t = await teamsRepo.insert(c, a.organizationId, name);
        await audit(c, a.organizationId, a.userId, "team", t.id, "team.created", { name }, requestId);
        return t;
      });
    } catch (e: any) {
      if (e.code === "23505") throw new AppError(409, "DUPLICATE", "A team with this name already exists");
      throw e;
    }
  },
  list(a: Actor, limit: number, offset: number) {
    return teamsRepo.list(a.organizationId, limit, offset);
  },
  async addMember(a: Actor, teamId: string, userId: string, requestId?: string) {
    canManage(a);
    await requireTeam(a, teamId);
    try {
      return await tx(async (c) => {
        if (!(await teamsRepo.isOrgMember(c, a.organizationId, userId))) {
          throw new AppError(400, "INVALID_REFERENCE", "User is not a member of your organization");
        }
        const m = await teamsRepo.addMember(c, a.organizationId, teamId, userId);
        await audit(c, a.organizationId, a.userId, "team", teamId, "team.member_added", { userId }, requestId);
        return m;
      });
    } catch (e: any) {
      if (e.code === "23505") throw new AppError(409, "DUPLICATE", "User is already in this team");
      throw e;
    }
  },
  async listMembers(a: Actor, teamId: string, limit: number, offset: number) {
    await requireTeam(a, teamId);
    return teamsRepo.listMembers(a.organizationId, teamId, limit, offset);
  },
};
