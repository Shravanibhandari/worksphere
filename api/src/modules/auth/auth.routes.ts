import { Router, type Response } from "express";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { AppError } from "../../middleware/errors.js";
import { authenticate, type Actor } from "../../middleware/auth.js";
import { loginLimiter } from "../../middleware/rateLimit.js";
import { loginSchema, refreshSchema } from "./auth.schemas.js";
import * as service from "./auth.service.js";

function parse<S extends ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  try {
    return schema.parse(body);
  } catch (e) {
    if (e instanceof ZodError) {
      throw new AppError(400, "VALIDATION_ERROR", e.issues.map((i) => i.path.join(".") + ": " + i.message).join("; "));
    }
    throw e;
  }
}

const noStore = (res: Response) => res.set("Cache-Control", "no-store");

export const authRouter = Router();

authRouter.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const b = parse(loginSchema, req.body);
    noStore(res).json(await service.login(b.email, b.password, b.organizationId));
  } catch (e) { next(e); }
});

authRouter.post("/refresh", async (req, res, next) => {
  try {
    const b = parse(refreshSchema, req.body);
    noStore(res).json(await service.refresh(b.refreshToken));
  } catch (e) { next(e); }
});

authRouter.post("/logout", async (req, res, next) => {
  try {
    const b = parse(refreshSchema, req.body);
    await service.logout(b.refreshToken);
    res.status(204).end();
  } catch (e) { next(e); }
});

authRouter.post("/logout-all", authenticate, async (_req, res, next) => {
  try {
    await service.logoutAll((res.locals.actor as Actor).userId);
    res.status(204).end();
  } catch (e) { next(e); }
});

authRouter.get("/me", authenticate, (_req, res) => {
  res.json({ actor: res.locals.actor });
});
