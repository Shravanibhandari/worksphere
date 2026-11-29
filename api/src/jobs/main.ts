// Worker process entry point:  npm run worker   (tsx src/jobs/main.ts)
import { pool } from "../db/pool.js";
import { startWorker } from "./worker.js";

async function main() {
  const w = await startWorker();
  console.log(JSON.stringify({ event: "worker_started" }));

  for (const sig of ["SIGTERM", "SIGINT"] as const) {
    process.on(sig, () => {
      void w.close().then(() => pool.end()).then(() => process.exit(0));
      setTimeout(() => process.exit(1), 15_000).unref(); // hard stop if a job hangs
    });
  }
}

main().catch((e) => {
  console.error(JSON.stringify({ event: "worker_start_failed", message: e.message }));
  process.exit(1);
});
