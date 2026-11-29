import type { Response } from "express";
import { makeRedis } from "../config/redis.js";
import type { RealtimeMessage } from "./publisher.js";

type Client = { userId: string; res: Response };

export const MAX_STREAMS_PER_USER = 5;

class Hub {
  private orgs = new Map<string, Set<Client>>();

  countForUser(orgId: string, userId: string) {
    let n = 0;
    for (const c of this.orgs.get(orgId) ?? []) if (c.userId === userId) n++;
    return n;
  }

  attach(orgId: string, client: Client) {
    const set = this.orgs.get(orgId) ?? new Set<Client>();
    set.add(client);
    this.orgs.set(orgId, set);
    return () => {
      set.delete(client);
      if (set.size === 0) this.orgs.delete(orgId);
    };
  }

  /** Delivers only to clients of THIS org (tenant isolation), optionally one user. */
  broadcast(orgId: string, msg: RealtimeMessage) {
    for (const c of this.orgs.get(orgId) ?? []) {
      if (msg.userId && msg.userId !== c.userId) continue;
      try {
        c.res.write(`id: ${msg.id}\nevent: ${msg.type}\ndata: ${JSON.stringify(msg.data)}\n\n`);
      } catch {
        /* client went away; 'close' handler cleans up */
      }
    }
  }

  size() {
    let n = 0;
    for (const s of this.orgs.values()) n += s.size;
    return n;
  }
}

export const hub = new Hub();

/** Subscribes this API instance to every tenant channel and fans out to local SSE clients. */
export async function startHub() {
  const sub = makeRedis();
  sub.on("error", (e) => console.error(JSON.stringify({ event: "hub_redis_error", message: e.message })));
  await sub.psubscribe("ws:org:*");
  sub.on("pmessage", (_pattern, channel, raw) => {
    try {
      hub.broadcast(channel.slice("ws:org:".length), JSON.parse(raw) as RealtimeMessage);
    } catch {
      /* ignore malformed message */
    }
  });
  return { stop: async () => void (await sub.quit().catch(() => undefined)) };
}
