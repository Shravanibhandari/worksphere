import { execSync } from "node:child_process";
import pg from "pg";
import { Redis } from "ioredis";

// Fresh schema + all migrations (via the project's own migrate.ts) + clean Redis db.
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgres://worksphere:worksphere_dev@localhost:5433/worksphere_test";
  const redisUrl = process.env.TEST_REDIS_URL ?? "redis://localhost:6379/1";
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  await c.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await c.end();
  execSync("npx tsx src/db/migrate.ts", {
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "test", TEST_DATABASE_URL: url },
  });
  const r = new Redis(redisUrl);
  await r.flushdb();
  await r.quit();
}

