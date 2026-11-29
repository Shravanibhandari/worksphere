import type { Request, Response } from "express";
import type { Actor } from "../../middleware/auth.js";
import { tasksService } from "./tasks.service.js";

const actor = (res: Response) => res.locals.actor as Actor;

export const tasksController = {
  async create(req: Request, res: Response) {
    res.status(201).json(await tasksService.create(actor(res), req.body, res.locals.requestId));
  },
  async get(req: Request, res: Response) {
    res.json(await tasksService.get(actor(res), String(req.params.id)));
  },
  async list(req: Request, res: Response) {
    const page = Number(req.query.page ?? 1) || 1;
    const pageSize = Number(req.query.pageSize ?? 20) || 20;
    res.json({ page, pageSize, items: await tasksService.list(actor(res), page, pageSize) });
  },
  async update(req: Request, res: Response) {
    res.json(await tasksService.update(actor(res), String(req.params.id), req.body, res.locals.requestId));
  },
  async activity(req: Request, res: Response) {
    res.json({ items: await tasksService.activity(actor(res), String(req.params.id)) });
  },
};