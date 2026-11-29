import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { fileEmailProvider } from "../src/integrations/email.provider.js";
import { signPayload } from "../src/integrations/signature.js";
import { processEmailNotifications } from "../src/modules/email/email.service.js";
import { count, seedOrg, token } from "./helpers.js";

const SECRET = "test-webhook-secret-test-webhook-secret";
let dir = "";
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "ws-a8-"));
  process.env.STORAGE_DIR = join(dir, "uploads");
  process.env.MAIL_DIR = join(dir, "mail");
  process.env.WEBHOOK_SECRET = SECRET;
});
beforeEach(async () => {
  await pool.query("TRUNCATE notifications, webhook_events CASCADE");
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
  await pool.end();
});

type Org = Awaited<ReturnType<typeof seedOrg>>;
const addTask = async (s: Org) =>
  (await pool.query(
    "INSERT INTO tasks (organization_id, project_id, title, created_by) VALUES ($1,$2,'T',$3) RETURNING id",
    [s.org, s.project, s.u1],
  )).rows[0].id as string;

describe("calendar webhook", () => {
  const event = (s: Org, taskId: string, id = "evt-1", dueDate = "2026-12-20") =>
    JSON.stringify({ id, type: "calendar.event.updated", data: { organizationId: s.org, taskId, dueDate } });
  const post = (body: string, signature = signPayload(SECRET, Buffer.from(body))) =>
    request(app).post("/api/v1/webhooks/calendar")
      .set("Content-Type", "application/json").set("x-webhook-signature", signature).send(body);
  const version = async (id: string) =>
    (await pool.query("SELECT version FROM tasks WHERE id=$1", [id])).rows[0].version;

  it("applies a signed event once, even when delivered concurrently", async () => {
    const s = await seedOrg();
    const t = await addTask(s);
    const body = event(s, t);
    const res = await Promise.all([post(body), post(body), post(body)]);
    expect(res.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(res.filter((r) => r.body.duplicate === false)).toHaveLength(1);
    expect(await version(t)).toBe(2);
    expect(await count("SELECT count(*) n FROM audit_events WHERE entity_id=$1", [t])).toBe(1);
  });

  it("rejects wrong, tampered and expired signatures", async () => {
    const s = await seedOrg();
    const t = await addTask(s);
    const body = event(s, t);
    const old = Math.floor(Date.now() / 1000) - 3600;
    expect((await post(body, "nonsense")).status).toBe(401);
    expect((await post(body, signPayload("x".repeat(32), Buffer.from(body)))).status).toBe(401);
    expect((await post(body + " ", signPayload(SECRET, Buffer.from(body)))).status).toBe(401);
    expect((await post(body, signPayload(SECRET, Buffer.from(body), old))).status).toBe(401);
    expect(await version(t)).toBe(1);
  });

  it("rejects an invalid payload", async () => {
    const s = await seedOrg();
    const t = await addTask(s);
    expect((await post(event(s, t, "evt-bad", "2026-02-30"))).status).toBe(400);
    expect((await post("not json")).status).toBe(400);
  });

  it("does not record a failed event, and cannot touch another organization's task", async () => {
    const a = await seedOrg();
    const b = await seedOrg();
    const t = await addTask(a);
    expect((await post(event(b, t))).status).toBe(404);
    expect(await count("SELECT count(*) n FROM webhook_events")).toBe(0);
    expect((await post(event(a, t))).body.duplicate).toBe(false);
  });
});

describe("attachments (object storage)", () => {
  const upload = async (s: Org, taskId: string, body: Buffer, type = "text/plain", role = "member") =>
    request(app).post(`/api/v1/tasks/${taskId}/attachments`)
      .set("Authorization", `Bearer ${await token(s.u1, s.org, role)}`)
      .set("Content-Type", type).set("X-File-Name", "notes.txt").send(body);

  it("uploads and downloads a file", async () => {
    const s = await seedOrg();
    const t = await addTask(s);
    const up = await upload(s, t, Buffer.from("hello"));
    expect(up.status).toBe(201);
    const down = await request(app).get(`/api/v1/tasks/${t}/attachments/${up.body.id}`)
      .set("Authorization", `Bearer ${await token(s.u1, s.org)}`);
    expect(down.status).toBe(200);
    expect(down.text).toBe("hello");
  });

  it("rejects bad type, mismatched content, oversize files and read-only users", async () => {
    const s = await seedOrg();
    const t = await addTask(s);
    expect((await upload(s, t, Buffer.from("x"), "application/zip")).status).toBe(415);
    expect((await upload(s, t, Buffer.from("not a png"), "image/png")).status).toBe(400);
    expect((await upload(s, t, Buffer.alloc(5 * 1024 * 1024 + 1, 97))).status).toBe(413);
    expect((await upload(s, t, Buffer.from("x"), "text/plain", "auditor")).status).toBe(403);
    expect(await count("SELECT count(*) n FROM attachments WHERE task_id=$1", [t])).toBe(0);
  });

  it("hides another organization's task and requires auth", async () => {
    const a = await seedOrg();
    const b = await seedOrg();
    const t = await addTask(a);
    expect((await upload(b, t, Buffer.from("x"))).status).toBe(404);
    expect((await request(app).get(`/api/v1/tasks/${t}/attachments`)).status).toBe(401);
  });
});

describe("notification email", () => {
  const notify = async (s: Org) => {
    await pool.query(
      `INSERT INTO notifications (organization_id, user_id, type, entity_type, entity_id, payload, dedupe_key)
       VALUES ($1::uuid,$2,'task_updated','task',gen_random_uuid(),'{"title":"T"}',$1::text)`,
      [s.org, s.u2],
    );
  };

  it("sends each notification once, even with two workers and repeat runs", async () => {
    await notify(await seedOrg());
    const first = await Promise.all([processEmailNotifications(), processEmailNotifications()]);
    expect(first[0].sent + first[1].sent).toBe(1);
    expect((await processEmailNotifications()).sent).toBe(0);
    expect(await readdir(process.env.MAIL_DIR!)).toHaveLength(1);
  });

  it("retries a failed send and recovers", async () => {
    await notify(await seedOrg());
    const down = { send: async () => { throw new Error("provider down"); } };
    expect(await processEmailNotifications(down, { retryDelaySeconds: 0 })).toEqual({ sent: 0, failed: 1 });
    expect(await processEmailNotifications(fileEmailProvider, { retryDelaySeconds: 0 })).toEqual({ sent: 1, failed: 0 });
    expect(await count("SELECT count(*) n FROM email_deliveries WHERE status='sent' AND attempts=2")).toBe(1);
  });

  it("stops after 5 failed attempts", async () => {
    await notify(await seedOrg());
    const down = { send: async () => { throw new Error("provider down"); } };
    for (let i = 0; i < 6; i++) await processEmailNotifications(down, { retryDelaySeconds: 0 });
    expect(await count("SELECT count(*) n FROM email_deliveries WHERE status='failed' AND attempts=5")).toBe(1);
  });
});
