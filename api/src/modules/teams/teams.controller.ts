import type { Request, Response } from "express";
import type { Actor } from "../../middleware/auth.js";
import { teamsService } from "./teams.service.js";

const actor = (res: Response) => res.locals.actor as Actor;

function paging(req: Request) {
  const page = Math.max(Math.trunc(Number(req.query.page)) || 1, 1);
  const pageSize = Math.min(Math.max(Math.trunc(Number(req.query.pageSize)) || 20, 1), 100);
  return { page, pageSize, offset: (page - 1) * pageSize };
}

export const teamsController = {
  async create(req: Request, res: Response) {
    res.status(201).json(await teamsService.create(actor(res), req.body.name, res.locals.requestId));
  },
  async list(req: Request, res: Response) {
    const { page, pageSize, offset } = paging(req);
    res.json({ page, pageSize, items: await teamsService.list(actor(res), pageSize, offset) });
  },
  async addMember(req: Request, res: Response) {
    res.status(201).json(await teamsService.addMember(actor(res), String(req.params.id), req.body.userId, res.locals.requestId));
  },
  async listMembers(req: Request, res: Response) {
    const { page, pageSize, offset } = paging(req);
    res.json({ page, pageSize, items: await teamsService.listMembers(actor(res), String(req.params.id), pageSize, offset) });
  },
};
