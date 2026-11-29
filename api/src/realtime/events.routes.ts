import { Router } from "express";
import { authenticate, type Actor } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";
import { hub, MAX_STREAMS_PER_USER } from "./hub.js";

/**
 * GET /api/v1/events  — Server-Sent Events.
 * Browsers' EventSource cannot send an Authorization header, so the frontend must use
 * fetch() streaming (e.g. @microsoft/fetch-event-source). We deliberately do NOT accept
 * tokens in the query string (they would leak into logs/history).
 */
export const eventsRouter = Router();
eventsRouter.use(authenticate);

eventsRouter.get("/", (req, res, next) => {
  const a = res.locals.actor as Actor;
  if (!a.organizationId) return next(new AppError(403, "FORBIDDEN", "No organization"));
  if (hub.countForUser(a.organizationId, a.userId) >= MAX_STREAMS_PER_USER) {
    return next(new AppError(429, "TOO_MANY_STREAMS", "Too many open event streams"));
  }
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no", // tell nginx/Caddy not to buffer
  });
  res.flushHeaders();
  res.write("retry: 3000\n\n");

  const detach = hub.attach(a.organizationId, { userId: a.userId, res });
  const heartbeat = setInterval(() => res.write(": hb\n\n"), 25_000);
  req.on("close", () => {
    clearInterval(heartbeat);
    detach();
  });
});
