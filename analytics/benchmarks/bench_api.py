"""Benchmark: latency of each endpoint for growing payload sizes (in-process)."""
import os
import time
from datetime import datetime, timedelta, timezone

os.environ["ANALYTICS_SERVICE_TOKEN"] = "bench-token"

from fastapi.testclient import TestClient  # noqa: E402

from analytics_service.main import app  # noqa: E402

ENDPOINTS = ["project-health", "workload", "cycle-time", "delivery"]
SIZES = (1_000, 5_000, 10_000)


def make_tasks(n):
    base = datetime(2026, 1, 1, tzinfo=timezone.utc)
    tasks = []
    for i in range(n):
        created = base + timedelta(hours=i % 5000)
        done = i % 3 == 0
        tasks.append({
            "task_id": f"T-{i}",
            "project_id": f"P-{i % 50}",
            "assignee_id": f"U-{i % 200}",
            "status": "done" if done else ("in_progress" if i % 3 == 1 else "todo"),
            "created_at": created.isoformat(),
            "completed_at": (created + timedelta(hours=24 + i % 96)).isoformat() if done else None,
            "due_date": "2026-06-30",
            "estimate_hours": float(i % 8),
        })
    return tasks


def main():
    client = TestClient(app)
    headers = {"X-Service-Token": "bench-token"}
    print(f"{'endpoint':<16}" + "".join(f"{n:>12,}" for n in SIZES) + "   (best of 3, ms)")
    payloads = {n: {"org_id": "org1", "as_of": "2026-11-29", "tasks": make_tasks(n)} for n in SIZES}
    for ep in ENDPOINTS:
        row = f"{ep:<16}"
        for n in SIZES:
            best = float("inf")
            for _ in range(3):
                start = time.perf_counter()
                r = client.post(f"/v1/analytics/{ep}", json=payloads[n], headers=headers)
                best = min(best, time.perf_counter() - start)
                assert r.status_code == 200, r.text
            row += f"{best * 1000:>12.0f}"
        print(row)
    print("Includes JSON parsing and validation; excludes network time.")


if __name__ == "__main__":
    main()
