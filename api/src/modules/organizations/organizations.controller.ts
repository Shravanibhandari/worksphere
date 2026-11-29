import type { Request, Response } from "express";
import type { Actor } from "../../middleware/auth.js";
import { organizationsService as service } from "./organizations.service.js";

const actor = (res: Response) => res.locals.actor as Actor;

function paging(req: Request) {
  const page = Math.max(Math.trunc(Number(req.query.page)) || 1, 1);
  const pageSize = Math.min(Math.max(Math.trunc(Number(req.query.pageSize)) || 20, 1), 100);
  return { page, pageSize, offset: (page - 1) * pageSize };
}

export const organizationsController = {
  async create(req: Request, res: Response) {
    res.status(201).json(await service.create(actor(res).userId, req.body, res.locals.requestId));
  },
  async current(_req: Request, res: Response) {
    res.json(await service.current(actor(res)));
  },
  async rename(req: Request, res: Response) {
    res.json(await service.rename(actor(res), req.body.name, res.locals.requestId));
  },
  async listMembers(req: Request, res: Response) {
    const { page, pageSize, offset } = paging(req);
    res.json({ page, pageSize, items: await service.listMembers(actor(res), pageSize, offset) });
  },
  async changeRole(req: Request, res: Response) {
    res.json(await service.changeRole(actor(res), String(req.params.id), req.body.role, res.locals.requestId));
  },
  async removeMember(req: Request, res: Response) {
    await service.removeMember(actor(res), String(req.params.id), res.locals.requestId);
    res.status(204).end();
  },
};
