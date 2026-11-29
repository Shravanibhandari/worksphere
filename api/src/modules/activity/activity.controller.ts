import type { Request, Response } from "express";
import type { Actor } from "../../middleware/auth.js";
import { activityService } from "./activity.service.js";

const actor = (res: Response) => res.locals.actor as Actor;

function paging(req: Request) {
  const page = Math.max(Math.trunc(Number(req.query.page)) || 1, 1);
  const pageSize = Math.min(Math.max(Math.trunc(Number(req.query.pageSize)) || 20, 1), 100);
  return { page, pageSize, offset: (page - 1) * pageSize };
}

export const activityController = {
  async list(req: Request, res: Response) {
    const { page, pageSize, offset } = paging(req);
    res.json({ page, pageSize, items: await activityService.list(actor(res), pageSize, offset) });
  },
};
