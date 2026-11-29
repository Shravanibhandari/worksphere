import { AppError } from "../../middleware/errors.js";
import type { Actor } from "../../middleware/auth.js";
import { notificationsRepo } from "./notifications.repository.js";

export const notificationsService = {
  list(a: Actor, page: number, pageSize: number) {
    const size = Math.min(Math.max(pageSize, 1), 100);
    return notificationsRepo.listForUser(a.organizationId, a.userId, size, (Math.max(page, 1) - 1) * size);
  },
  async markRead(a: Actor, id: string) {
    // Scoped by org AND user: you can only touch your own notifications (404 otherwise).
    const row = await notificationsRepo.markRead(a.organizationId, a.userId, id);
    if (!row) throw new AppError(404, "NOT_FOUND", "Notification not found");
    return row;
  },
};
