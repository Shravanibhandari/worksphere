"""Benchmark: time and peak memory as the row count grows.

The number of distinct tasks is fixed, so peak memory should stay roughly
flat while rows grow (memory scales with tasks, not rows).
"""
import os
import tempfile
import time
import tracemalloc
from datetime import date

from worksphere_processing.metrics import TaskTracker, summarize
from worksphere_processing.reader import read_records

TASKS = 5_000
HEADER = "org_id,task_id,project_id,user_id,event_type,timestamp,due_date\n"


def generate(path, rows):
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(HEADER)
        for i in range(rows):
            task = i % TASKS
            rnd = i // TASKS
            event = "created" if rnd == 0 else ("completed" if rnd == 2 else "assigned")
            ts = (f"2026-{1 + (i // 40000) % 12:02d}-{1 + (i // 1440) % 28:02d}"
                  f"T{(i // 60) % 24:02d}:{i % 60:02d}:00Z")
            f.write(f"org{task % 3},T-{task},P-{task % 50},U-{task % 200},"
                    f"{event},{ts},2026-06-15\n")


def run(path):
    tracker = TaskTracker()
    count = 0
    for rec in read_records(path):
        tracker.add(rec)
        count += 1
    summarize(tracker, date(2026, 11, 29))
    return count


def main():
    print(f"{'rows':>10} {'seconds':>9} {'rows/sec':>10} {'peak MB':>9} {'file MB':>8}")
    for rows in (100_000, 500_000, 1_000_000):
        fd, path = tempfile.mkstemp(suffix=".csv")
        os.close(fd)
        try:
            generate(path, rows)
            start = time.perf_counter()
            run(path)
            secs = time.perf_counter() - start

            tracemalloc.start()
            run(path)
            peak = tracemalloc.get_traced_memory()[1]
            tracemalloc.stop()

            size = os.path.getsize(path) / 1e6
            print(f"{rows:>10,} {secs:>9.2f} {rows / secs:>10,.0f} "
                  f"{peak / 1e6:>9.2f} {size:>8.1f}")
        finally:
            os.remove(path)


if __name__ == "__main__":
    main()
