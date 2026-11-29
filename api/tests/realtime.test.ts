import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";
import { hub, startHub } from "../src/realtime/hub.js";
import { closePublisher, publishRealtime } from "../src/realtime/publisher.js";
import { buildApp, seedOrg, sleep, token, waitFor } from "./helpers.js";

let server: Server; let base: string; let stopHub: () => Promise<void>;

beforeAll(async () => {
  server = buildApp().listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  stopHub = (await startHub()).stop;
});
afterAll(async () => {
  await stopHub(); await closePublisher(); server.closeAllConnections(); server.close(); await pool.end();
});

/** Opens an SSE stream with fetch (so we can send the Authorization header) and collects text. */
async function openStream(tok: string) {
  const ac = new AbortController(); let buf = "";
  const res = await fetch(`${base}/api/v1/events`, { headers: { Authorization: `Bearer ${tok}` }, signal: ac.signal });
  if (res.ok) {
    (async () => {
      const r = res.body!.getReader(); const dec = new TextDecoder();
      try { for (;;) { const { done, value } = await r.read(); if (done) break; buf += dec.decode(value); } } catch { /* aborted */ }
    })();
  }
  return { res, text: () => buf, close: () => ac.abort() };
}

describe("SSE realtime", () => {
  it("rejects unauthenticated clients", async () => {
    expect((await fetch(`${base}/api/v1/events`)).status).toBe(401);
  });

  it("delivers an org event to that org only (tenant isolation)", async () => {
    const A = await seedOrg(); const B = await seedOrg();
    const a = await openStream(await token(A.u1, A.org)); const b = await openStream(await token(B.u1, B.org));
    expect(a.res.headers.get("content-type")).toContain("text/event-stream");
    await waitFor(async () => hub.size() >= 2);

    await publishRealtime(A.org, { id: "evt-1", type: "task.updated", data: { taskId: "t1", version: 2 } });
    await waitFor(async () => a.text().includes("evt-1"));
    await sleep(400);
    expect(a.text()).toContain("event: task.updated");
    expect(b.text()).not.toContain("evt-1"); // org B never sees org A's event
    a.close(); b.close();
  });

  it("targeted events reach only the intended user inside the org", async () => {
    const A = await seedOrg();
    const u1 = await openStream(await token(A.u1, A.org)); const u2 = await openStream(await token(A.u2, A.org));
    await waitFor(async () => hub.size() >= 2);
    await publishRealtime(A.org, { id: "only-u2", type: "notification.created", userId: A.u2, data: { n: 1 } });
    await waitFor(async () => u2.text().includes("only-u2"));
    await sleep(300);
    expect(u1.text()).not.toContain("only-u2");
    u1.close(); u2.close();
  });

  it("caps open streams per user (429) and frees slots when clients disconnect", async () => {
    const A = await seedOrg(); const tok = await token(A.u1, A.org);
    const open = [];
    for (let i = 0; i < 5; i++) open.push(await openStream(tok));
    const sixth = await fetch(`${base}/api/v1/events`, { headers: { Authorization: `Bearer ${tok}` } });
    expect(sixth.status).toBe(429);
    await sixth.body?.cancel();
    open.forEach((o) => o.close());
    await waitFor(async () => hub.countForUser(A.org, A.u1) === 0);
  });
});
