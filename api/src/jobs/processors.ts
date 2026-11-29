import { UnrecoverableError } from "bullmq";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { notificationsRepo } from "../modules/notifications/notifications.repository.js";
import { publishRealtime, type RealtimeMessage } from "../realtime/publisher.js";

export type Deps = { publish: (orgId: string, msg: RealtimeMessage) => Promise<void> };
const defaultDeps: Deps = { publish: publishRealtime };

const uuid = z.string().uuid();
export const taskEventSchema = z.object({
  organizationId: uuid,
  taskId: uuid,
  version: z.number().int().min(1),
  actorId: uuid,
  title: z.string(),
  recipients: z.array(uuid).max(50),
  changes: z.record(z.string(), z.unknown()).default({}),
});

/**
 * Handles task.created / task.assigned / task.updated.
 * Idempotent: running the same event any number of times yields exactly one notification
 * per (topic, task, version, recipient). Safe under retries, duplicate jobs and worker restarts.
 */
export async function processTaskEvent(topic: string, raw: unknown, deps: Deps = defaultDeps) {
  const parsed = taskEventSchema.safeParse(raw);
  // Malformed payloads can never succeed: do not burn retries on them.
  if (!parsed.success) throw new UnrecoverableError("Invalid task event payload");
  const e = parsed.data;

  const recipients = [...new Set(e.recipients)].filter((u) => u !== e.actorId);
  const keys = recipients.map((u) => `${topic}:${e.taskId}:v${e.version}:${u}`);
  const type = topic.replace(".", "_");
  const payload = { taskId: e.taskId, title: e.title, version: e.version, actorId: e.actorId, changes: e.changes };

  const { created, rows } = recipients.length
    ? await notificationsRepo.insertMany(pool, {
        organizationId: e.organizationId, userIds: recipients, keys, type, entityId: e.taskId, payload,
      })
    : { created: 0, rows: [] };

  // Realtime is at-least-once: on a retry we re-publish existing rows too, and clients
  // de-duplicate on `id`. (The DB row, not the push, is the source of truth.)
  for (const n of rows) {
    await deps.publish(e.organizationId, {
      id: n.id, type: "notification.created", userId: n.user_id, data: { ...n },
    });
  }
  await deps.publish(e.organizationId, {
    id: `${topic}:${e.taskId}:v${e.version}`, type: topic, data: { taskId: e.taskId, version: e.version },
  });
  return { created };
}

/** Due-soon / overdue reminders; one notification per (task, due date) however often this runs. */
export async function processDueReminders(deps: Deps = defaultDeps, limit = 1000) {
  const { rows } = await pool.query(
    `SELECT id, organization_id, assignee_id, title, to_char(due_date,'YYYY-MM-DD') AS due
       FROM tasks
      WHERE deleted_at IS NULL AND assignee_id IS NOT NULL
        AND status IN ('todo','in_progress','in_review')
        AND due_date <= current_date + 1
      ORDER BY due_date LIMIT $1`,
    [limit],
  );
  let created = 0;
  for (const t of rows) {
    const r = await notificationsRepo.insertMany(pool, {
      organizationId: t.organization_id, userIds: [t.assignee_id], keys: [`reminder:${t.id}:${t.due}`],
      type: "task_due", entityId: t.id, payload: { taskId: t.id, title: t.title, dueDate: t.due },
    });
    created += r.created;
    if (r.created) {
      const n = r.rows[0];
      await deps.publish(t.organization_id, { id: n.id, type: "notification.created", userId: n.user_id, data: { ...n } });
    }
  }
  return { scanned: rows.length, created };
}
