import { Router, type Request, type Response } from "express";
import type { Actor } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { wrap, checkId } from "../../middleware/http.js";
import { authenticate } from "../../middleware/auth.js";
import { milestonesService } from "./milestones.service.js";
import { createMilestoneSchema } from "./milestones.schema.js";

const actor = (res: Response) => res.locals.actor as Actor;

export const milestonesRouter = Router({ mergeParams: true });
milestonesRouter.use(authenticate, checkId);

milestonesRouter.get("/", wrap(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1) || 1;
  const pageSize = Number(req.query.pageSize ?? 20) || 20;
  res.json({ page, pageSize, items: await milestonesService.list(actor(res), String(req.params.id), page, pageSize) });
}));

milestonesRouter.post("/", validateBody(createMilestoneSchema), wrap(async (req: Request, res: Response) => {
  res.status(201).json(await milestonesService.create(actor(res), String(req.params.id), req.body, res.locals.requestId));
}));
