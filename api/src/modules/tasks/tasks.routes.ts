import { Router, type Request, type Response, type NextFunction } from "express";
import { authenticate } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { AppError } from "../../middleware/errors.js";
import { tasksController as c } from "./tasks.controller.js";
import { createTaskSchema, updateTaskSchema } from "./tasks.schema.js";

const uuid = /^[0-9a-f-]{36}$/i;
const wrap = (fn: (q: Request, s: Response) => Promise<void>) => (q: Request, s: Response, n: NextFunction) =>
  fn(q, s).catch(n);
const checkId = (q: Request, _s: Response, n: NextFunction) =>
  uuid.test(String(q.params.id)) ? n() : n(new AppError(400, "VALIDATION", "Invalid id"));

export const tasksRouter = Router();
tasksRouter.use(authenticate);
tasksRouter.get("/", wrap(c.list));
tasksRouter.post("/", validateBody(createTaskSchema), wrap(c.create));
tasksRouter.get("/:id", checkId, wrap(c.get));
tasksRouter.patch("/:id", checkId, validateBody(updateTaskSchema), wrap(c.update));
tasksRouter.get("/:id/activity", checkId, wrap(c.activity));