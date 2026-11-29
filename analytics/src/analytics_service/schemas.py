"""Request payload models. All input is validated here."""
from datetime import date, datetime, timezone
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

MAX_TASKS = 10_000


def _utc(value):
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


class TaskIn(BaseModel):
    task_id: str = Field(min_length=1, max_length=64)
    project_id: str = Field(min_length=1, max_length=64)
    assignee_id: str | None = Field(default=None, max_length=64)
    status: Literal["todo", "in_progress", "done"]
    created_at: datetime
    completed_at: datetime | None = None
    due_date: date | None = None
    estimate_hours: float | None = Field(default=None, ge=0, le=10_000)

    @field_validator("created_at", "completed_at")
    @classmethod
    def normalize_tz(cls, value):
        return _utc(value)

    @model_validator(mode="after")
    def check_dates(self):
        if self.status == "done" and self.completed_at is None:
            raise ValueError("completed_at is required when status is done")
        if self.completed_at is not None and self.completed_at < self.created_at:
            raise ValueError("completed_at must not be before created_at")
        return self


class AnalyticsRequest(BaseModel):
    org_id: str = Field(min_length=1, max_length=64)
    as_of: date
    tasks: list[TaskIn] = Field(max_length=MAX_TASKS)
