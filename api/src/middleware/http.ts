import type { Request, Response, NextFunction } from "express";
import { AppError } from "./errors.js";

const uuid = /^[0-9a-f-]{36}$/i;

export const wrap =
  (fn: (q: Request, s: Response) => Promise<void>) => (q: Request, s: Response, n: NextFunction) =>
    fn(q, s).catch(n);

export const checkId = (q: Request, _s: Response, n: NextFunction) =>
  uuid.test(String(q.params.id)) ? n() : n(new AppError(400, "VALIDATION", "Invalid id"));