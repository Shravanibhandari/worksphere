import { pool } from "../../db/pool.js";
import { fileEmailProvider, type EmailProvider } from "../../integrations/email.provider.js";

const MAX_ATTEMPTS = 5;
const SEND_TIMEOUT_MS = 10_000;

function withTimeout<T>(p: Promise<T>, ms: number) {
  let timer: NodeJS.Timeout;
  const limit = new Promise<never>((_r, reject) => {
    timer = setTimeout(() => reject(new Error("Email provider timed out")), ms);
  });
  return Promise.race([p, limit]).finally(() => clearTimeout(timer));
}

/**
 * Emails recent notifications. Safe to run repeatedly and on several workers:
 * one delivery row per notification, claimed with SKIP LOCKED.
 */
export async function processEmailNotifications(
  provider: EmailProvider = fileEmailProvider,
  opts: { retryDelaySeconds?: number; limit?: number } = {},
) {
  await pool.query(
    `INSERT INTO email_deliveries (notification_id)
     SELECT id FROM notifications WHERE created_at > now() - interval '1 day'
     ON CONFLICT (notification_id) DO NOTHING`,
  );

  const tried: string[] = [];
  let sent = 0;
  let failed = 0;
  while (tried.length < (opts.limit ?? 100)) {
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      const { rows } = await c.query(
        `SELECT d.id, d.attempts, u.email, n.type, n.payload->>'title' AS title
           FROM email_deliveries d
           JOIN notifications n ON n.id = d.notification_id
           JOIN memberships m ON m.organization_id = n.organization_id AND m.user_id = n.user_id
           JOIN users u ON u.id = n.user_id
          WHERE d.status = 'pending' AND d.next_attempt_at <= now() AND NOT (d.id = ANY($1::uuid[]))
          ORDER BY d.created_at LIMIT 1
          FOR UPDATE OF d SKIP LOCKED`,
        [tried],
      );
      const d = rows[0];
      if (!d) {
        await c.query("COMMIT");
        break;
      }
      tried.push(d.id);
      try {
        await withTimeout(
          provider.send(
            { to: d.email, subject: `WorkSphere: ${d.type}`, text: `Update on task: ${d.title ?? "(untitled)"}` },
            d.id,
          ),
          SEND_TIMEOUT_MS,
        );
        await c.query(
          "UPDATE email_deliveries SET status='sent', attempts=attempts+1, sent_at=now(), last_error=NULL WHERE id=$1",
          [d.id],
        );
        sent++;
      } catch (e: any) {
        const attempts = d.attempts + 1;
        await c.query(
          `UPDATE email_deliveries SET attempts=$2, last_error=$3, status=$4,
                  next_attempt_at = now() + make_interval(secs => $5) WHERE id=$1`,
          [
            d.id, attempts, String(e?.message ?? e).slice(0, 500),
            attempts >= MAX_ATTEMPTS ? "failed" : "pending",
            (opts.retryDelaySeconds ?? 60) * attempts,
          ],
        );
        failed++;
      }
      await c.query("COMMIT");
    } catch (e) {
      await c.query("ROLLBACK").catch(() => undefined);
      throw e;
    } finally {
      c.release();
    }
  }
  return { sent, failed };
}
