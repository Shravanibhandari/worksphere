"""Activity record model and row validation."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timezone

EVENT_TYPES = frozenset({"created", "assigned", "completed", "reopened"})
REQUIRED_COLUMNS = (
    "org_id", "task_id", "project_id", "user_id", "event_type", "timestamp",
)


class RecordError(ValueError):
    """Raised when a single input row is invalid."""


@dataclass(frozen=True, slots=True)
class ActivityRecord:
    org_id: str
    task_id: str
    project_id: str
    user_id: str
    event_type: str
    timestamp: datetime  # always timezone-aware (UTC)
    due_date: date | None


def parse_row(row: dict[str, str | None]) -> ActivityRecord:
    """Validate one CSV row and convert it to an ActivityRecord."""
    values = {}
    for col in REQUIRED_COLUMNS:
        value = (row.get(col) or "").strip()
        if not value:
            raise RecordError(f"missing value for '{col}'")
        values[col] = value

    if values["event_type"] not in EVENT_TYPES:
        raise RecordError(f"unknown event_type '{values['event_type']}'")

    try:
        ts = datetime.fromisoformat(values["timestamp"])
    except ValueError:
        raise RecordError(f"invalid timestamp '{values['timestamp']}'") from None
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    else:
        ts = ts.astimezone(timezone.utc)

    due_raw = (row.get("due_date") or "").strip()
    due = None
    if due_raw:
        try:
            due = date.fromisoformat(due_raw)
        except ValueError:
            raise RecordError(f"invalid due_date '{due_raw}'") from None

    return ActivityRecord(timestamp=ts, due_date=due, **{
        k: v for k, v in values.items() if k != "timestamp"
    })