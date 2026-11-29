import express, { Router, type ErrorRequestHandler } from "express";
import { z } from "zod";
import { tx } from "../../db/tx.js";
import { verifySignature } from "../../integrations/signature.js";
import { AppError } from "../../middleware/errors.js";
import { wrap } from "../../middleware/http.js";

const eventSchema = z.object({
  id: z.string().min(1).max(100),
  type: z.literal("calendar.event.updated"),
  data: z.object({
    organizationId: z.string().uuid(),
    taskId: z.string().uuid(),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => {
      const d = new Date(`${s}T00:00:00Z`);
      return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
    }, "Invalid date"),
  }),
});

export const webhooksRouter = Router();

/** Inbound calendar webhook: a rescheduled calendar event moves the task's due date. */
webhooksRouter.post(
  "/calendar",
  // The signature covers the exact bytes, so read the raw body (mounted before express.json).
  express.raw({ type: () => true, limit: "100kb" }),
  wrap(async (req, res) => {
    const secret = process.env.WEBHOOK_SECRET ?? "";
    if (secret.length < 32) throw new AppError(503, "NOT_CONFIGURED", "Webhook is not configured");
    const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!verifySignature(secret, body, req.header("x-webhook-signature") ?? "")) {
      throw new AppError(401, "INVALID_SIGNATURE", "Invalid webhook signature");
    }
    let json: unknown;
    try {
      json = JSON.parse(body.toString("utf8"));
    } catch {
      throw new AppError(400, "VALIDATION", "Body is not valid JSON");
    }
    const parsed = eventSchema.safeParse(json);
    if (!parsed.success) throw new AppError(400, "VALIDATION", "Invalid event payload");
    const e = parsed.data;

    // The de-duplication row and the task change commit together, or not at all.
    const duplicate = await tx(async (c) => {
      const first = await c.query(
        `INSERT INTO webhook_events (provider, event_id, event_type) VALUES ('calendar',$1,$2)
         ON CONFLICT DO NOTHING RETURNING event_id`,
        [e.id, e.type],
      );
      if (!first.rowCount) return true;
      const t = await c.query(
        `UPDATE tasks SET due_date=$3, version=version+1, updated_at=now()
          WHERE id=$1 AND organization_id=$2 AND deleted_at IS NULL RETURNING version`,
        [e.data.taskId, e.data.organizationId, e.data.dueDate],
      );
      if (!t.rowCount) throw new AppError(404, "NOT_FOUND", "Task not found");
      await c.query(
        `INSERT INTO audit_events (organization_id, actor_id, entity_type, entity_id, action, changes, request_id)
         VALUES ($1,NULL,'task',$2,'task.updated',$3,$4)`,
        [
          e.data.organizationId, e.data.taskId,
          JSON.stringify({ dueDate: e.data.dueDate, version: t.rows[0].version, source: "calendar" }),
          res.locals.requestId,
        ],
      );
      return false;
    });
    res.json({ received: true, duplicate });
  }),
);

const tooLarge: ErrorRequestHandler = (err, _req, _res, next) =>
  next(err?.type === "entity.too.large" ? new AppError(413, "TOO_LARGE", "Payload too large") : err);
webhooksRouter.use(tooLarge);
