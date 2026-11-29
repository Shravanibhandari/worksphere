import type { RequestHandler } from "express";
import { jwtVerify } from "jose";
import { AppError } from "./errors.js";
import { authConfig } from "../config/auth.js";

export type Actor = { userId: string; organizationId: string; role: string };

// Bearer access token (short-lived JWT, HS256 only).
export const authenticate: RequestHandler = async (req, res, next) => {
  try {
    const h = req.headers.authorization ?? "";
    if (!h.startsWith("Bearer ")) throw new AppError(401, "UNAUTHENTICATED", "Missing token");
    const { payload } = await jwtVerify(h.slice(7), authConfig.key, { algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.role !== "string") {
      throw new AppError(401, "UNAUTHENTICATED", "Invalid token");
    }
    res.locals.actor = {
      userId: String(payload.sub),
      organizationId: String(payload.org ?? ""),
      role: payload.role,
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

// Record-level tenant check: use inside services after loading a row.
export function assertSameTenant(actor: Actor, rowOrgId: string | null | undefined): void {
  if (!actor.organizationId || rowOrgId !== actor.organizationId) {
    // 404, not 403: don't reveal that the record exists in another tenant
    throw new AppError(404, "NOT_FOUND", "Resource not found");
  }
}
