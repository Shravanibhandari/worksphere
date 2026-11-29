import { AppError } from "../../middleware/errors.js";
import type { Actor } from "../../middleware/auth.js";
import { tx } from "../../db/tx.js";
import { audit } from "../../db/audit.js";
import { projectsRepo } from "../projects/projects.repository.js";
import { milestonesRepo } from "./milestones.repository.js";

async function requireProject(a: Actor, projectId: string) {
  const p = await projectsRepo.findById(a.organizationId, projectId);
  if (!p) throw new AppError(404, "NOT_FOUND", "Project not found");
}

export const milestonesService = {
  async create(a: Actor, projectId: string, data: any, requestId?: string) {
    if (!["owner", "manager"].includes(a.role)) throw new AppError(403, "FORBIDDEN", "Only owners and managers can add milestones");
    await requireProject(a, projectId);
    return tx(async (c) => {
      const m = await milestonesRepo.insert(c, a.organizationId, projectId, data);
      await audit(c, a.organizationId, a.userId, "milestone", m.id, "milestone.created", { title: m.title, projectId }, requestId);
      return m;
    });
  },
  async list(a: Actor, projectId: string, page: number, pageSize: number) {
    await requireProject(a, projectId);
    const size = Math.min(Math.max(pageSize, 1), 100);
    return milestonesRepo.listByProject(a.organizationId, projectId, size, (Math.max(page, 1) - 1) * size);
  },
};
