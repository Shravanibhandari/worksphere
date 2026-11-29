"""Single-pass task tracking and productivity metrics."""
from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass
from datetime import date, datetime

from .models import ActivityRecord
from .overdue import is_overdue


@dataclass(slots=True)
class TaskState:
    org_id: str
    task_id: str
    project_id: str
    user_id: str                       # user on the most recent event
    created_at: datetime | None = None
    due_date: date | None = None
    done: bool = False
    completed_at: datetime | None = None
    last_ts: datetime | None = None    # latest event seen (any type)
    status_ts: datetime | None = None  # latest completed/reopened event


class TaskTracker:
    """Folds a stream of events into one TaskState per (org, task)."""

    def __init__(self) -> None:
        self._tasks: dict[tuple[str, str], TaskState] = {}

    def add(self, rec: ActivityRecord) -> None:
        key = (rec.org_id, rec.task_id)
        task = self._tasks.get(key)
        if task is None:
            task = TaskState(rec.org_id, rec.task_id, rec.project_id, rec.user_id)
            self._tasks[key] = task

        if rec.due_date is not None:
            task.due_date = rec.due_date

        if rec.event_type == "created" and (
            task.created_at is None or rec.timestamp < task.created_at
        ):
            task.created_at = rec.timestamp

        # Events can arrive out of order, so compare timestamps.
        if task.last_ts is None or rec.timestamp >= task.last_ts:
            task.last_ts = rec.timestamp
            task.user_id = rec.user_id
            task.project_id = rec.project_id

        if rec.event_type in ("completed", "reopened") and (
            task.status_ts is None or rec.timestamp >= task.status_ts
        ):
            task.status_ts = rec.timestamp
            task.done = rec.event_type == "completed"
            task.completed_at = rec.timestamp if task.done else None

    def tasks(self) -> Iterator[TaskState]:
        return iter(self._tasks.values())

    def __len__(self) -> int:
        return len(self._tasks)


@dataclass(slots=True)
class _Bucket:
    total: int = 0
    completed: int = 0
    open: int = 0
    overdue: int = 0
    cycle_sum_hours: float = 0.0
    cycle_n: int = 0

    def add(self, task: TaskState, as_of: date) -> None:
        self.total += 1
        if task.done:
            self.completed += 1
            if task.created_at and task.completed_at:
                hours = (task.completed_at - task.created_at).total_seconds() / 3600
                if hours >= 0:
                    self.cycle_sum_hours += hours
                    self.cycle_n += 1
        else:
            self.open += 1
        if is_overdue(task, as_of):
            self.overdue += 1

    def as_dict(self) -> dict:
        return {
            "tasks_total": self.total,
            "completed": self.completed,
            "open": self.open,
            "overdue": self.overdue,
            "avg_cycle_hours": (
                round(self.cycle_sum_hours / self.cycle_n, 2) if self.cycle_n else None
            ),
        }


def summarize(tracker: TaskTracker, as_of: date) -> dict:
    """Per-user and per-project metrics. Groups are always scoped by org_id."""
    users: dict[tuple[str, str], _Bucket] = {}
    projects: dict[tuple[str, str], _Bucket] = {}
    for task in tracker.tasks():
        users.setdefault((task.org_id, task.user_id), _Bucket()).add(task, as_of)
        projects.setdefault((task.org_id, task.project_id), _Bucket()).add(task, as_of)

    return {
        "as_of": as_of.isoformat(),
        "users": [
            {"org_id": o, "user_id": u, **b.as_dict()}
            for (o, u), b in sorted(users.items())
        ],
        "projects": [
            {"org_id": o, "project_id": p, **b.as_dict()}
            for (o, p), b in sorted(projects.items())
        ],
    }