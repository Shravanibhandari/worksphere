import { AppError } from "../../middleware/errors.js";
import type { Actor } from "../../middleware/auth.js";
import { tx } from "../../db/tx.js";
import { audit } from "../../db/audit.js";
import { projectsRepo } from "./projects.repository.js";

function canManage(a: Actor) {
  if (!["owner", "manager"].includes(a.role)) throw new AppError(403, "FORBIDDEN", "Only owners and managers can change projects");
}

export const projectsService = {
  async create(a: Actor, data: any, requestId?: string) {
    canManage(a);
    try {
      return await tx(async (c) => {
        const p = await projectsRepo.insert(c, a.organizationId, a.userId, data);
        await audit(c, a.organizationId, a.userId, "project", p.id, "project.created", { name: p.name }, requestId);
        return p;
      });
    } catch (e: any) {
      if (e.code === "23503") throw new AppError(400, "INVALID_REFERENCE", "Team not found in your organization");
      throw e;
    }
  },
  async get(a: Actor, id: string) {
    const p = await projectsRepo.findById(a.organizationId, id);
    if (!p) throw new AppError(404, "NOT_FOUND", "Project not found");
    return p;
  },
  list(a: Actor, page: number, pageSize: number) {
    const size = Math.min(Math.max(pageSize, 1), 100);
    return projectsRepo.list(a.organizationId, size, (Math.max(page, 1) - 1) * size);
  },
  async update(a: Actor, id: string, data: any, requestId?: string) {
    canManage(a);
    return tx(async (c) => {
      const p = await projectsRepo.update(c, a.organizationId, id, data);
      if (!p) throw new AppError(404, "NOT_FOUND", "Project not found");
      await audit(c, a.organizationId, a.userId, "project", id, "project.updated", data, requestId);
      return p;
    });
  },
};