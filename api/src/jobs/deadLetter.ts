import { UnrecoverableError, type Job } from "bullmq";
import { pool } from "../db/pool.js";
import { EVENTS_QUEUE, getEventsQueue } from "./queues.js";

/** Persist jobs that are permanently failed (retries exhausted or non-retryable). */
export async function recordDeadLetter(job: Job, err: Error) {
  const max = job.opts.attempts ?? 1;
  if (job.attemptsMade < max && !(err instanceof UnrecoverableError)) return false; // will retry
  await pool.query(
    `INSERT INTO failed_jobs (queue, job_id, name, payload, error, attempts)
     VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (queue, job_id) DO NOTHING`,
    [EVENTS_QUEUE, String(job.id), job.name, JSON.stringify(job.data), String(err.message).slice(0, 1000), job.attemptsMade],
  );
  console.error(JSON.stringify({ event: "job_dead_lettered", jobId: job.id, name: job.name, attempts: job.attemptsMade }));
  return true;
}

/**
 * Controlled recovery: re-enqueue one dead-lettered job. The jobId is deterministic
 * (`replay-<id>`) so double-clicking replay cannot enqueue twice, and the processor is
 * idempotent so replaying can never create duplicate notifications.
 */
export async function replayFailedJob(id: string) {
  const { rows } = await pool.query("SELECT * FROM failed_jobs WHERE id=$1 AND replayed_at IS NULL", [id]);
  if (!rows[0]) return false;
  await getEventsQueue().add(rows[0].name, rows[0].payload, { jobId: `replay-${rows[0].id}` });
  await pool.query("UPDATE failed_jobs SET replayed_at = now() WHERE id=$1", [id]);
  return true;
}
