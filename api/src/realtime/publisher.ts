import type { Redis } from "ioredis";
import { makeRedis } from "../config/redis.js";

export type RealtimeMessage = {
  id: string; // stable id: clients de-duplicate on it (delivery is at-least-once)
  type: string;
  userId?: string; // if set, only this user in the org receives it
  data: unknown;
};

export const channelFor = (orgId: string) => `ws:org:${orgId}`;

let pub: Redis | undefined;

/** One channel per tenant, so a subscriber can never see another org's events. */
export async function publishRealtime(orgId: string, msg: RealtimeMessage): Promise<void> {
  pub ??= makeRedis({ maxRetriesPerRequest: 2 });
  await pub.publish(channelFor(orgId), JSON.stringify(msg));
}

export async function closePublisher() {
  await pub?.quit().catch(() => undefined);
  pub = undefined;
}
