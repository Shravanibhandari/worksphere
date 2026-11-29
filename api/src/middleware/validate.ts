import type { RequestHandler } from "express";
import type { ZodSchema } from "zod";
import { AppError } from "./errors.js";

export const validateBody =
  (schema: ZodSchema): RequestHandler =>
  (req, _res, next) => {
    const r = schema.safeParse(req.body);
    if (!r.success) {
      return next(new AppError(400, "VALIDATION", r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")));
    }
    req.body = r.data;
    next();
  };