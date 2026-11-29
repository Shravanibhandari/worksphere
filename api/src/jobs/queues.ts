import { Queue } from "bullmq";
import { makeRedis } from "../config/redis.js";

export const EVENTS_QUEUE = "ws-events";

export const DEFAULT_JOB_OPTS = {
  attempts: 5,
  backoff: { type: "exponential" as const, delay: 2000 },
  removeOnComplete: { age: 3600, count: 1000 },
  removeOnFail: { count: 5000 }, // failed jobs stay inspectable; also copied to failed_jobs
};

let queue: Queue | undefined;

/** Producer connection fails fast when Redis is down (no unbounded offline queue). */
export function getEventsQueue(): Queue {
  queue ??= new Queue(EVENTS_QUEUE, {
    connection: makeRedis({ enableOfflineQueue: false, maxRetriesPerRequest: 1 }),
    defaultJobOptions: DEFAULT_JOB_OPTS,
  });
  return queue;
}

export async function closeEventsQueue() {
  await queue?.close().catch(() => undefined);
  queue = undefined;
}
