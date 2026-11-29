import { Worker, type Job } from "bullmq";
import { pool } from "../db/pool.js";
import { makeRedis } from "../config/redis.js";
import { closePublisher } from "../realtime/publisher.js";
import { processEmailNotifications } from "../modules/email/email.service.js";
import { processProjectAnalytics } from "./analytics.js";
import { recordDeadLetter } from "./deadLetter.js";
import { startDispatcher } from "./dispatcher.js";
import { processDueReminders, processTaskEvent, type Deps } from "./processors.js";
import { closeEventsQueue, EVENTS_QUEUE, getEventsQueue } from "./queues.js";

const log = (o: Record<string, unknown>) => console.log(JSON.stringify(o));

export async function startWorker(opts: { deps?: Deps; concurrency?: number; pollMs?: number; scheduler?: boolean } = {}) {
  const worker = new Worker(
    EVENTS_QUEUE,
    async (job: Job) => {
      const t0 = Date.now();
      const out = job.name === "due-reminders"
        ? await processDueReminders(opts.deps)
        : job.name === "project-analytics"
          ? await processProjectAnalytics()
          : job.name === "email-notifications"
            ? await processEmailNotifications()
            : await processTaskEvent(job.name, job.data, opts.deps);
      log({ event: "job_done", jobId: job.id, name: job.name, attempt: job.attemptsMade + 1, ms: Date.now() - t0, ...out });
      return out;
    },
    // BullMQ requires maxRetriesPerRequest:null on the worker connection.
    { connection: makeRedis({ maxRetriesPerRequest: null }), concurrency: opts.concurrency ?? 5 },
  );

  worker.on("failed", (job, err) => {
    if (!job) return;
    log({ event: "job_failed", jobId: job.id, name: job.name, attempt: job.attemptsMade, error: err.message });
    void recordDeadLetter(job, err).catch((e) => log({ event: "dead_letter_write_failed", message: e.message }));
  });
  worker.on("error", (e) => log({ event: "worker_error", message: e.message }));

  const dispatcher = await startDispatcher(opts.pollMs);

  if (opts.scheduler !== false) {
    // Idempotent upsert: restarting the worker never creates a second schedule.
    await getEventsQueue().upsertJobScheduler("due-reminders", { every: 15 * 60 * 1000 }, { name: "due-reminders" });
    await getEventsQueue().upsertJobScheduler("project-analytics", { every: 60 * 60 * 1000 }, { name: "project-analytics" });
    await getEventsQueue().upsertJobScheduler("email-notifications", { every: 60 * 1000 }, { name: "email-notifications" });
  }

  let closing: Promise<void> | undefined;
  const close = () =>
    (closing ??= (async () => {
      log({ event: "worker_shutdown_start" });
      await dispatcher.stop();
      await worker.close(); // waits for the in-flight job; unfinished jobs are re-run (idempotent)
      await closeEventsQueue();
      await closePublisher();
      log({ event: "worker_shutdown_done" });
    })());

  return { worker, dispatcher, close };
}
