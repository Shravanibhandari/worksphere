import { pool } from "../../db/pool.js";
import { AppError } from "../../middleware/errors.js";
import type { Actor } from "../../middleware/auth.js";
import { tasksRepo } from "./tasks.repository.js";
import { outboxRepo } from "../outbox/outbox.repository.js";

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
        // Outbox row is committed atomically with the task: no event without a task, no task without an event.
        if (t.assignee_id && t.assignee_id !== a.userId) {
          await outboxRepo.add(c, a.organizationId, "task.assigned", {
            taskId: t.id, version: t.version, actorId: a.userId, title: t.title,
            recipients: [t.assignee_id], changes: { assigneeId: t.assignee_id },
          });
        }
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
        const exists = await tasksRepo.findById(a.organizationId, id, c); // same connection as the tx: never grab a 2nd pool slot while holding one
        if (!exists) throw new AppError(404, "NOT_FOUND", "Task not found");
        throw new AppError(409, "VERSION_CONFLICT", "Task was changed by someone else. Reload and retry.");
      }
      await tasksRepo.audit(c, a.organizationId, a.userId, id, "task.updated", { ...changes, version: t.version }, requestId);
      const recipients = [...new Set([t.assignee_id, t.created_by].filter(Boolean))].filter((u) => u !== a.userId);
      await outboxRepo.add(c, a.organizationId, "task.updated", {
        taskId: id, version: t.version, actorId: a.userId, title: t.title, recipients, changes,
      });
      return t;
    });
  },
  async activity(a: Actor, id: string) {
    await this.get(a, id);
    return tasksRepo.activity(a.organizationId, id, 100);
  },
};
