import type { Request, Response } from "express";
import type { Actor } from "../../middleware/auth.js";
import { commentsService } from "./comments.service.js";

const actor = (res: Response) => res.locals.actor as Actor;

function paging(req: Request) {
  const page = Math.max(Math.trunc(Number(req.query.page)) || 1, 1);
  const pageSize = Math.min(Math.max(Math.trunc(Number(req.query.pageSize)) || 20, 1), 100);
  return { page, pageSize, offset: (page - 1) * pageSize };
}

export const commentsController = {
  async create(req: Request, res: Response) {
    res.status(201).json(await commentsService.create(actor(res), String(req.params.id), req.body.body, res.locals.requestId));
  },
  async list(req: Request, res: Response) {
    const { page, pageSize, offset } = paging(req);
    res.json({ page, pageSize, items: await commentsService.list(actor(res), String(req.params.id), pageSize, offset) });
  },
  async remove(req: Request, res: Response) {
    await commentsService.remove(actor(res), String(req.params.id), String(req.params.commentId), res.locals.requestId);
    res.status(204).end();
  },
};
