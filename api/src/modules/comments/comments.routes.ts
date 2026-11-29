import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { AppError } from "../../middleware/errors.js";
import { wrap, checkId } from "../../middleware/http.js";
import { commentsController as c } from "./comments.controller.js";
import { createCommentSchema } from "./comments.schema.js";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const commentsRouter = Router({ mergeParams: true });
commentsRouter.use(authenticate, checkId);
commentsRouter.get("/", wrap(c.list));
commentsRouter.post("/", validateBody(createCommentSchema), wrap(c.create));
commentsRouter.delete(
  "/:commentId",
  (req, _res, next) =>
    uuid.test(String(req.params.commentId)) ? next() : next(new AppError(400, "VALIDATION", "Invalid id")),
  wrap(c.remove),
);
