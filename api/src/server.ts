import { app } from "./app.js";
import { pool } from "./db/pool.js";
import { startHub } from "./realtime/hub.js";

const port = Number(process.env.PORT ?? 4000);
const server = app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});

// Realtime is optional infrastructure: the API still serves requests if Redis is down.
const hubReady = startHub().catch((e) => {
  console.error(JSON.stringify({ event: "hub_start_failed", message: e.message }));
  return undefined;
});

// Graceful shutdown: stop accepting, let in-flight requests finish, then release resources.
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.on(sig, () => {
    server.close(async () => {
      await (await hubReady)?.stop();
      await pool.end();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}

