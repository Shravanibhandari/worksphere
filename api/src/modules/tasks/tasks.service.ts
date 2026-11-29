import { pool } from "../../db/pool.js";
import { AppError } from "../../middleware/errors.js";
import type { Actor } from "../../middleware/auth.js";
import { tasksRepo } from "./tasks.repository.js";

const WRITE_ROLES = ["owner", "manager", "member"];

function canWrite(a: Actor) {
  if (!WRITE_ROLES.includes(a.role)) throw new AppError(403, "FORBIDDEN", "Read-only role");
}

async function tx<T>(fn: (c: any) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const out = await fn(c);
    await c.query("COMMIT");
    return out;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}

export const tasksService = {
  async create(a: Actor, data: any, requestId?: string) {
    canWrite(a);
    try {
      return await tx(async (c) => {
        const t = await tasksRepo.insert(c, a.organizationId, a.userId, data);
        await tasksRepo.audit(c, a.organizationId, a.userId, t.id, "task.created", { title: t.title }, requestId);
        return t;
      });
    } catch (e: any) {
      if (e.code === "23503") throw new AppError(400, "INVALID_REFERENCE", "Project not found in your organization");
      throw e;
    }
  },
  async get(a: Actor, id: string) {
    const t = await tasksRepo.findById(a.organizationId, id);
    if (!t) throw new AppError(404, "NOT_FOUND", "Task not found");
    return t;
  },
  list(a: Actor, page: number, pageSize: number) {
    const size = Math.min(Math.max(pageSize, 1), 100);
    return tasksRepo.list(a.organizationId, size, (Math.max(page, 1) - 1) * size);
  },
  async update(a: Actor, id: string, data: any, requestId?: string) {
    canWrite(a);
    return tx(async (c) => {
      const { version, ...changes } = data;
      const t = await tasksRepo.updateVersioned(c, a.organizationId, id, version, changes);
      if (!t) {
        const exists = await tasksRepo.findById(a.organizationId, id);
        if (!exists) throw new AppError(404, "NOT_FOUND", "Task not found");
        throw new AppError(409, "VERSION_CONFLICT", "Task was changed by someone else. Reload and retry.");
      }
      await tasksRepo.audit(c, a.organizationId, a.userId, id, "task.updated", { ...changes, version: t.version }, requestId);
      return t;
    });
  },
  async activity(a: Actor, id: string) {
    await this.get(a, id);
    return tasksRepo.activity(a.organizationId, id, 100);
  },
};