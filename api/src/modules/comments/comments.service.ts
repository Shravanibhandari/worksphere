import { AppError } from "../../middleware/errors.js";
import type { Actor } from "../../middleware/auth.js";
import { tx } from "../../db/tx.js";
import { audit } from "../../db/audit.js";
import { commentsRepo } from "./comments.repository.js";

function canWrite(a: Actor) {
  if (!["owner", "manager", "member"].includes(a.role)) throw new AppError(403, "FORBIDDEN", "Read-only role");
}

async function requireTask(a: Actor, taskId: string) {
  if (!(await commentsRepo.taskExists(a.organizationId, taskId))) throw new AppError(404, "NOT_FOUND", "Task not found");
}

export const commentsService = {
  async create(a: Actor, taskId: string, body: string, requestId?: string) {
    canWrite(a);
    await requireTask(a, taskId);
    return tx(async (c) => {
      const comment = await commentsRepo.insert(c, a.organizationId, taskId, a.userId, body);
      await audit(c, a.organizationId, a.userId, "task", taskId, "comment.created", { commentId: comment.id }, requestId);
      return comment;
    });
  },
  async list(a: Actor, taskId: string, limit: number, offset: number) {
    await requireTask(a, taskId);
    return commentsRepo.list(a.organizationId, taskId, limit, offset);
  },
  async remove(a: Actor, taskId: string, commentId: string, requestId?: string) {
    canWrite(a);
    await tx(async (c) => {
      const comment = await commentsRepo.lock(c, a.organizationId, taskId, commentId);
      if (!comment) throw new AppError(404, "NOT_FOUND", "Comment not found");
      if (comment.author_id !== a.userId && !["owner", "manager"].includes(a.role)) {
        throw new AppError(403, "FORBIDDEN", "You can only delete your own comments");
      }
      await commentsRepo.softDelete(c, commentId);
      await audit(c, a.organizationId, a.userId, "task", taskId, "comment.deleted", { commentId }, requestId);
    });
  },
};
