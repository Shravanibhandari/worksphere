import { Router, type Request, type Response, type NextFunction } from "express";
import { authenticate, type Actor } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errors.js";
import { notificationsService } from "./notifications.service.js";

const uuid = /^[0-9a-f-]{36}$/i;
const actor = (res: Response) => res.locals.actor as Actor;
const wrap = (fn: (q: Request, s: Response) => Promise<void>) => (q: Request, s: Response, n: NextFunction) =>
  fn(q, s).catch(n);

export const notificationsRouter = Router();
notificationsRouter.use(authenticate);

notificationsRouter.get("/", wrap(async (req, res) => {
  const page = Number(req.query.page ?? 1) || 1;
  const pageSize = Number(req.query.pageSize ?? 20) || 20;
  res.json({ page, pageSize, items: await notificationsService.list(actor(res), page, pageSize) });
}));

notificationsRouter.post("/:id/read", wrap(async (req, res) => {
  if (!uuid.test(String(req.params.id))) throw new AppError(400, "VALIDATION", "Invalid id");
  res.json(await notificationsService.markRead(actor(res), String(req.params.id)));
}));
