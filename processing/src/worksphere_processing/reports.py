"""Report writers. The overdue CSV is written row by row."""
import csv
import json
from collections.abc import Iterable
from pathlib import Path

OVERDUE_FIELDS = [
    "org_id", "project_id", "task_id", "user_id", "due_date", "days_overdue",
]


def write_json(path, data) -> None:
    with Path(path).open("w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
        f.write("\n")


def write_overdue_csv(path, rows: Iterable[dict]) -> int:
    count = 0
    with Path(path).open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=OVERDUE_FIELDS)
        writer.writeheader()
        for row in rows:
            writer.writerow(row)
            count += 1
    return count
