import { AppError } from "../../middleware/errors.js";
import type { Actor } from "../../middleware/auth.js";
import { activityRepo } from "./activity.repository.js";

export const activityService = {
  async list(a: Actor, limit: number, offset: number) {
    if (!["owner", "manager", "auditor"].includes(a.role)) {
      throw new AppError(403, "FORBIDDEN", "You cannot view organization activity");
    }
    return activityRepo.list(a.organizationId, limit, offset);
  },
};
