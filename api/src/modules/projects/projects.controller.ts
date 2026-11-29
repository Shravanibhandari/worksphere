import type { Request, Response } from "express";
import type { Actor } from "../../middleware/auth.js";
import { projectsService } from "./projects.service.js";

const actor = (res: Response) => res.locals.actor as Actor;

export const projectsController = {
  async create(req: Request, res: Response) {
    res.status(201).json(await projectsService.create(actor(res), req.body, res.locals.requestId));
  },
  async get(req: Request, res: Response) {
    res.json(await projectsService.get(actor(res), String(req.params.id)));
  },
  async list(req: Request, res: Response) {
    const page = Number(req.query.page ?? 1) || 1;
    const pageSize = Number(req.query.pageSize ?? 20) || 20;
    res.json({ page, pageSize, items: await projectsService.list(actor(res), page, pageSize) });
  },
  async update(req: Request, res: Response) {
    res.json(await projectsService.update(actor(res), String(req.params.id), req.body, res.locals.requestId));
  },
};