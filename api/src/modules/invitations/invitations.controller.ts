import type { Request, Response } from "express";
import type { Actor } from "../../middleware/auth.js";
import { invitationsService } from "./invitations.service.js";

const actor = (res: Response) => res.locals.actor as Actor;

export const invitationsController = {
  async create(req: Request, res: Response) {
    res.status(201).json(await invitationsService.create(actor(res), req.body, res.locals.requestId));
  },
  async list(req: Request, res: Response) {
    const page = Math.max(Math.trunc(Number(req.query.page)) || 1, 1);
    const pageSize = Math.min(Math.max(Math.trunc(Number(req.query.pageSize)) || 20, 1), 100);
    const items = await invitationsService.list(actor(res), pageSize, (page - 1) * pageSize);
    res.json({ page, pageSize, items });
  },
  async revoke(req: Request, res: Response) {
    res.json(await invitationsService.revoke(actor(res), String(req.params.id), res.locals.requestId));
  },
  async accept(req: Request, res: Response) {
    res.json(await invitationsService.accept(actor(res).userId, req.body.token, res.locals.requestId));
  },
};
