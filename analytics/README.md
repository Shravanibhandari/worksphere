# worksphere-analytics

Independently deployable FastAPI service for WorkSphere project health,
workload, cycle-time and delivery analytics.

Assessment 06 - FastAPI analytics service.

## Service boundary

The service is **stateless and owns no data**. The Express API (system of
record) sends the task data in each request and receives computed analytics.
Nothing is stored here, so there is no duplicated business data.

## Setup

    cd analytics
    pip install -e ".[dev]"
    copy .env.example .env      # then set ANALYTICS_SERVICE_TOKEN

    # PowerShell
    $env:ANALYTICS_SERVICE_TOKEN = "a-long-random-value"
    python -m uvicorn analytics_service.main:app --port 8001

Interactive docs (Swagger UI): http://localhost:8001/docs

## Authentication

Service-to-service shared secret in the `X-Service-Token` header, compared in
constant time (`hmac.compare_digest`). Missing or wrong token: 401. Token not
configured on the server: 503. `/health` and `/ready` need no token.
The secret comes from the environment; only `.env.example` is committed.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | /health | liveness |
| GET | /ready | readiness (503 until the token is configured) |
| POST | /v1/analytics/project-health | per-project counts, rates and health rating |
| POST | /v1/analytics/workload | open tasks, estimate hours and overdue per assignee |
| POST | /v1/analytics/cycle-time | average, median and p90 hours from creation to completion |
| POST | /v1/analytics/delivery | completed tasks per ISO week and on-time rate |

Request body (all analytics endpoints):

    {
      "org_id": "org1",
      "as_of": "2026-11-29",
      "tasks": [
        {"task_id": "T1", "project_id": "P1", "assignee_id": "U1",
         "status": "done", "created_at": "2026-11-01T00:00:00Z",
         "completed_at": "2026-11-03T00:00:00Z", "due_date": "2026-11-05",
         "estimate_hours": 4}
      ]
    }

## Validation and errors

- `status` must be `todo`, `in_progress` or `done`; ids are 1-64 characters.
- `done` tasks require `completed_at`; `completed_at` may not precede
  `created_at`; estimates are 0-10,000; at most 10,000 tasks per request.
- Naive timestamps are treated as UTC.
- Errors use one format and never echo the submitted values or stack traces:

      {"error": {"code": "validation_error", "message": "...",
                 "request_id": "...", "details": [{"field": "...", "message": "..."}]}}

- Every response carries `X-Request-ID` (the caller's value or a generated
  one), and each request is logged as one structured JSON line.

## Metric definitions

- **Overdue:** task not `done` with `due_date` strictly before `as_of`.
- **Project health** (based on overdue tasks / open tasks): under 10% is
  `healthy`, under 30% is `at_risk`, otherwise `critical`. These thresholds
  are a documented assumption and easy to change in `calculations.py`.
- **Cycle time:** hours from `created_at` to `completed_at` for done tasks;
  p90 uses the nearest-rank method.
- **On-time rate:** done tasks with a due date completed on or before it.

## Design decisions

- Calculations live in `calculations.py` as pure functions, separate from the
  web layer, so they are easy to test and reuse.
- Pydantic models validate all input at the boundary.
- A single request is limited to one organization (`org_id`), so analytics
  never mix tenants; the caller (Express) is responsible for sending only that
  organization's tasks after its own authorization checks.
- The token is read from the environment on each request so tests and
  deployments can change it without code changes.

## Tests

    python -m pytest -v

14 tests cover auth (missing, wrong, unconfigured token), each endpoint's
numbers, empty input, invalid status, date rules, no echo of invalid input,
readiness and request-ID echo. Latest run: `docs/test-run.txt`.

## Benchmark

    python benchmarks/bench_api.py

In-process latency, best of 3, in milliseconds (includes JSON parsing and
validation, excludes network time); see `docs/benchmark.txt`:

| Endpoint | 1,000 tasks | 5,000 tasks | 10,000 tasks |
|---|---|---|---|
| project-health | 14 | 39 | 75 |
| workload | 14 | 43 | 79 |
| cycle-time | 15 | 43 | 70 |
| delivery | 11 | 37 | 68 |

Time grows roughly linearly with payload size. Numbers depend on the machine.

## Known limitations

- Shared-secret auth only (no per-caller identity, no token rotation).
- No rate limiting; payload size is capped at 10,000 tasks per request.
- Not yet wired into the Express API (the Node side calls this service later).
- Health thresholds are assumptions, not validated against real data.
- Single process; containerization comes in the Docker assessment.
