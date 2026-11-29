// Usage: npx tsx src/jobs/replay.ts <failed_job_id>   (or "list")
import { pool } from "../db/pool.js";
import { replayFailedJob } from "./deadLetter.js";
import { closeEventsQueue } from "./queues.js";

async function main() {
  const arg = process.argv[2];
  if (arg === "list" || !arg) {
    const { rows } = await pool.query(
      "SELECT id, name, error, attempts, failed_at, replayed_at FROM failed_jobs ORDER BY failed_at DESC LIMIT 50",
    );
    console.table(rows);
  } else {
    console.log((await replayFailedJob(arg)) ? "re-enqueued" : "not found or already replayed");
  }
  await closeEventsQueue();
  await pool.end();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
