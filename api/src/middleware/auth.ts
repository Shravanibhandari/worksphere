import type { RequestHandler } from "express";
import { jwtVerify } from "jose";
import { AppError } from "./errors.js";

export type Actor = { userId: string; organizationId: string; role: string };

// Temporary auth (hardened in Assessment 04): bearer JWT signed with AUTH_SECRET.
export const authenticate: RequestHandler = async (req, res, next) => {
  try {
    const h = req.headers.authorization ?? "";
    if (!h.startsWith("Bearer ")) throw new AppError(401, "UNAUTHENTICATED", "Missing token");
    const key = new TextEncoder().encode(process.env.AUTH_SECRET ?? "");
    const { payload } = await jwtVerify(h.slice(7), key);
    res.locals.actor = {
      userId: String(payload.sub),
      organizationId: String(payload.org),
      role: String(payload.role),
    } satisfies Actor;
    next();
  } catch (e) {
    next(e instanceof AppError ? e : new AppError(401, "UNAUTHENTICATED", "Invalid token"));
  }
};

export const requireRole =
  (...roles: string[]): RequestHandler =>
  (_req, res, next) => {
    const a = res.locals.actor as Actor;
    if (!roles.includes(a.role)) return next(new AppError(403, "FORBIDDEN", "Insufficient role"));
    next();
  };