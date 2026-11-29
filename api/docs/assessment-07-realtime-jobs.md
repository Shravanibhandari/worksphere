# Assessment 07 – Real-time updates and job queues (+ Capstone)

## Architecture
```
PATCH /tasks/:id ──► Postgres TX ─┬─ UPDATE tasks ... WHERE version=$n     (optimistic lock)
                                  ├─ INSERT audit_events                   (history)
                                  ├─ INSERT outbox_events + pg_notify      (event, same TX)
                                  └─ COMMIT
                     worker: LISTEN outbox_events / poll 2s
                       └─ dispatcher (FOR UPDATE SKIP LOCKED) ─► BullMQ (jobId = outbox id)
                            └─ processor ─► INSERT notifications ON CONFLICT(dedupe_key) DO NOTHING
                                           └─► Redis PUBLISH ws:org:<orgId>
API instance: SUBSCRIBE ws:org:* ─► Hub ─► SSE clients of that org only (GET /api/v1/events)
```
The Express API never talks to Redis on the write path. Redis down = delayed notifications, not failed updates.

## Key decisions
| Concern | Decision | Why |
|---|---|---|
| Lost update | `UPDATE … WHERE id AND version=$n`, `version+1`; 0 rows → **409 VERSION_CONFLICT** | Optimistic locking; no long-held locks |
| Event never lost | **Transactional outbox** | Event exists iff the change committed, even if Redis is down |
| Duplicate notifications | `notifications.dedupe_key UNIQUE` = `topic:task:version:recipient`, `ON CONFLICT DO NOTHING` | Idempotency enforced by the DB, atomic with the insert; safe under retries, duplicate jobs, restarts, replays |
| Duplicate enqueue | BullMQ `jobId = outbox id` + SKIP LOCKED | Re-publishing after a crash is a no-op |
| Retries | 5 attempts, exponential backoff (2s base); malformed payload → `UnrecoverableError` (no retry) | Don't retry what can never succeed |
| Dead letter | `failed_jobs` table (+ BullMQ failed set) | Durable, queryable, survives Redis loss |
| Recovery | `npx tsx src/jobs/replay.ts list` / `replay.ts <id>`; replay jobId `replay-<id>` | Controlled, double-replay-proof |
| Worker restart | SIGTERM → `worker.close()` waits for in-flight job; stalled jobs are re-run (idempotent) | |
| Realtime | SSE over Redis pub/sub, one channel per org | Works across multiple API instances; tenant isolation by construction |
| SSE auth | `Authorization` header (use fetch streaming on the frontend), **no token in URL** | Tokens in URLs leak into logs |
| Realtime guarantee | At-least-once; client de-dupes on `id`; DB row is the source of truth | |
| Reminders | BullMQ job scheduler every 15 min; key `reminder:<task>:<due_date>` | Re-running never re-notifies |

## Bug found and fixed while building this
`tasksService.update()` called `tasksRepo.findById()` (uses `pool`) **inside** the transaction (which already holds a pool connection). With ≥10 concurrent conflicting updates (pool max = 10) every request held one connection and waited for a second → **pool deadlock, API hangs**. Fix: `findById(org, id, db)` now runs on the transaction's own client. Regression test: "holds under 20 parallel writers".

## Setup
```bash
cd api
npm install
docker start worksphere-postgres worksphere-redis   # Postgres on 5433, Redis on 6379
# .env  ->  DATABASE_URL, TEST_DATABASE_URL (database worksphere_test), REDIS_URL=redis://localhost:6379
npm run migrate            # includes 009_notifications_outbox.sql and 011_project_analytics.sql
npm run dev                # API on http://localhost:4000
npx tsx src/jobs/main.ts   # worker, second terminal
npx tsx src/jobs/replay.ts list   # dead-lettered jobs
```
Tests need Redis db 1 (`TEST_REDIS_URL`, default `redis://localhost:6379/1`) and `TEST_DATABASE_URL` set in the shell,
because the Vitest config does not read it from `.env`. The tests **erase** that database's `public` schema, so use only a test database.
PowerShell: set `$env:TEST_DATABASE_URL` to the `.env` value, then run `npx vitest run`.

## Frontend usage (SSE with auth header)
```ts
import { fetchEventSource } from "@microsoft/fetch-event-source";
fetchEventSource(`${API}/api/v1/events`, {
  headers: { Authorization: `Bearer ${accessToken}` },
  onmessage(e) { if (e.event === "task.updated") queryClient.invalidateQueries({ queryKey: ["task", JSON.parse(e.data).taskId] }); },
});
```

## Analytics job
The hourly `project-analytics` job stores total, open, overdue and per-status task counts, one row per project per day
(idempotent upsert on `project_id, snapshot_date`). `GET /api/v1/analytics/projects[?projectId=]` returns the latest
snapshot, scoped to the caller's organization.

## Test results
Full suite on this repository's migrations: **12 files, 103 tests passed** (`evidence/test-run.txt`).
Fix needed for a fresh database: `008_refresh_tokens_processed_events.sql` now uses `IF NOT EXISTS` for
`refresh_tokens`, which `004_auth_refresh_tokens.sql` already creates (`010` then rebuilds the table).

## Known limitations / honest notes
- **Redis must persist data** (`--appendonly yes` + volume). Jobs already handed to Redis live only there; if Redis loses its disk, those jobs are lost (the outbox row is already marked published). A periodic reconciliation job would close this gap; not implemented.
- Notification **recipients** are the task's assignee and creator. Email delivery is Assessment 08; the provider call goes inside the same idempotent processor.
- Recipients are not re-checked against current org membership at delivery time (they come from an org-scoped task row).
