# worksphere-processing

Streaming Python package that processes large WorkSphere task-activity exports
(CSV), calculates productivity metrics, finds overdue work and writes
JSON/CSV reports without loading the dataset into memory.

Assessment 05 - Advanced Python processing.

## Setup

    cd processing
    pip install -e ".[dev]"

Requires Python 3.11+ (developed on 3.14). Standard library only; `pytest` is
a dev dependency.

## Input format

CSV with a header row:

    org_id,task_id,project_id,user_id,event_type,timestamp,due_date

| Column | Rules |
|---|---|
| org_id, task_id, project_id, user_id | required, non-empty |
| event_type | one of `created`, `assigned`, `completed`, `reopened` |
| timestamp | required ISO-8601 (naive values are treated as UTC) |
| due_date | optional `YYYY-MM-DD` |

A sample is in `samples/activity_sample.csv` (8 valid rows, 3 deliberately bad).

## Usage

    python -m worksphere_processing --input samples/activity_sample.csv --out-dir out --as-of 2026-11-29

Options: `--as-of YYYY-MM-DD` (default today), `--strict` (stop on the first
bad row, exit code 2). Outputs in `--out-dir`:

- `summary.json` - per-user and per-project metrics, row counts
- `overdue.csv` - overdue tasks with `days_overdue`
- `rejects.csv` - rejected rows with line number and reason

Exit codes: 0 success, 2 unusable input or invalid arguments.

## Metrics

Per user and per project, always scoped by `org_id`: tasks total, completed,
open, overdue, and average cycle time in hours (first `created` to final
`completed`). A task is overdue if it is not completed and its due date is
strictly before `--as-of` (due exactly on `--as-of` is not overdue).

## Design decisions

- **Streaming:** `read_records` is a generator over `csv.DictReader`, so rows
  are validated and consumed one at a time.
- **Bounded state:** instead of keeping rows, `TaskTracker` keeps one small
  state object per (org, task). Memory grows with the number of distinct
  tasks, not the number of events. Overdue detection needs each task's final
  state, so this is the minimum that must be kept.
- **Out-of-order events:** state is decided by event timestamps, not file
  order, so shuffled exports give the same result.
- **Reopened tasks:** the latest completed/reopened event wins.
- **Validation:** bad rows are skipped and logged to `rejects.csv` with line
  number and reason; `--strict` fails fast instead. File-level problems
  (missing file, missing columns, empty file) raise `InputFormatError`.
- **Deterministic time:** `as_of` is a parameter, never read from the clock
  inside the logic, so tests are repeatable.
- **Tenant isolation:** every group key includes `org_id`; the same task id in
  two organizations is tracked separately (covered by a test).
- **Standard library only:** avoids dependency problems and keeps the package
  light; a trade-off is no pandas conveniences.
- **Safe errors:** users see short messages, never stack traces.

## Tests

    python -m pytest -v

19 tests cover the success path, malformed rows, strict mode, missing/empty
files, the due-date boundary, reopened and out-of-order events, cross-org
separation and the CLI end to end. Latest run: `docs/test-run.txt`.

## Benchmark

    python benchmarks/bench_stream.py

Fixed 5,000 tasks, growing row count (`docs/benchmark.txt`):

| Rows | Seconds | Rows/sec | Peak memory (MB) | File (MB) |
|---|---|---|---|---|
| 100,000 | 0.51 | 194,984 | 3.10 | 6.3 |
| 500,000 | 2.57 | 194,646 | 3.10 | 31.5 |
| 1,000,000 | 5.15 | 194,291 | 3.10 | 63.0 |

Rows grow 10x and peak memory stays flat, which supports the streaming claim.
Peak memory measured with `tracemalloc`.

## Known limitations

- CSV input only (no JSONL or database source yet).
- Memory scales with the number of distinct tasks; an export with hundreds of
  millions of distinct tasks would need an external store or sort-based approach.
- Output is written locally; it is not yet wired into the Node API or the
  FastAPI analytics service (Assessment 06).
- Timestamps without a timezone are assumed to be UTC.
- Benchmark data is synthetic; times depend on the machine.
