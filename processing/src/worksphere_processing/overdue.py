"""Overdue-work detection."""
from __future__ import annotations

from collections.abc import Iterable, Iterator
from datetime import date
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from .metrics import TaskState


def is_overdue(task: "TaskState", as_of: date) -> bool:
    """Open task whose due date is strictly before ``as_of``.

    A task due exactly on ``as_of`` is not overdue yet.
    """
    return (not task.done) and task.due_date is not None and task.due_date < as_of


def iter_overdue(tasks: Iterable["TaskState"], as_of: date) -> Iterator[dict]:
    for task in tasks:
        if is_overdue(task, as_of):
            yield {
                "org_id": task.org_id,
                "project_id": task.project_id,
                "task_id": task.task_id,
                "user_id": task.user_id,
                "due_date": task.due_date.isoformat(),
                "days_overdue": (as_of - task.due_date).days,
            }