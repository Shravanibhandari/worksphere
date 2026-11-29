import express from "express";
import { SignJWT } from "jose";
import { randomUUID } from "node:crypto";
import { pool } from "../src/db/pool.js";
import { errorHandler, notFound } from "../src/middleware/errors.js";
import { requestId } from "../src/middleware/requestId.js";
import { notificationsRouter } from "../src/modules/notifications/notifications.routes.js";
import { tasksRouter } from "../src/modules/tasks/tasks.routes.js";
import { eventsRouter } from "../src/realtime/events.routes.js";

/** Self-contained app (only the routers under test) so tests don't depend on unrelated modules. */
export function buildApp() {
  const app = express();
  app.use(requestId);
  app.use(express.json());
  app.use("/api/v1/tasks", tasksRouter);
  app.use("/api/v1/notifications", notificationsRouter);
  app.use("/api/v1/events", eventsRouter);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

const key = new TextEncoder().encode(process.env.AUTH_SECRET!);
export const token = (userId: string, orgId: string, role = "member") =>
  new SignJWT({ role, org: orgId }).setProtectedHeader({ alg: "HS256" }).setSubject(userId)
    .setExpirationTime("15m").sign(key);

const insertId = async (sql: string, args: unknown[]) =>
  (await pool.query(sql, args)).rows[0].id as string;

export async function seedOrg() {
  const slug = `org-${randomUUID()}`;
  const org = await insertId("INSERT INTO organizations (name, slug) VALUES ($1, $1) RETURNING id", [slug]);
  const mkUser = async () => {
    const user = await insertId(
      "INSERT INTO users (email, password_hash, full_name) VALUES ($1, 'x', 'U') RETURNING id",
      [`${randomUUID()}@t.dev`],
    );
    await pool.query(
      "INSERT INTO memberships (organization_id, user_id, role) VALUES ($1, $2, 'member')",
      [org, user],
    );
    return user;
  };
  const [u1, u2, u3] = [await mkUser(), await mkUser(), await mkUser()];
  const project = await insertId(
    "INSERT INTO projects (organization_id, name, created_by) VALUES ($1, 'P', $2) RETURNING id",
    [org, u1],
  );
  return { org, u1, u2, u3, project };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function waitFor<T>(fn: () => Promise<T | undefined | false>, ms = 8000): Promise<T> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await fn();
    if (v) return v as T;
    await sleep(50);
  }
  throw new Error("waitFor timed out");
}

export const count = async (sql: string, args: unknown[] = []) =>
  Number((await pool.query(sql, args)).rows[0].n);
