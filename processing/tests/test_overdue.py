from datetime import date

from worksphere_processing.metrics import TaskTracker
from worksphere_processing.models import parse_row
from worksphere_processing.overdue import is_overdue, iter_overdue

AS_OF = date(2026, 11, 29)


def ev(event, ts, task="T-1", due="2026-11-10", org="org1", user="U-1", project="P-1"):
    return parse_row({
        "org_id": org, "task_id": task, "project_id": project, "user_id": user,
        "event_type": event, "timestamp": ts, "due_date": due,
    })


def build(*events):
    t = TaskTracker()
    for e in events:
        t.add(e)
    return t


def only(t):
    return next(t.tasks())


def test_open_task_past_due_is_overdue():
    t = build(ev("created", "2026-11-01T09:00:00Z"))
    assert is_overdue(only(t), AS_OF)


def test_due_exactly_on_as_of_is_not_overdue():
    t = build(ev("created", "2026-11-01T09:00:00Z", due="2026-11-29"))
    assert not is_overdue(only(t), AS_OF)


def test_completed_task_is_not_overdue():
    t = build(ev("created", "2026-11-01T09:00:00Z"),
              ev("completed", "2026-11-05T09:00:00Z"))
    assert not is_overdue(only(t), AS_OF)


def test_reopened_task_becomes_overdue_again():
    t = build(ev("created", "2026-11-01T09:00:00Z"),
              ev("completed", "2026-11-05T09:00:00Z"),
              ev("reopened", "2026-11-06T09:00:00Z"))
    assert is_overdue(only(t), AS_OF)


def test_task_without_due_date_is_never_overdue():
    t = build(ev("created", "2026-11-01T09:00:00Z", due=""))
    assert not is_overdue(only(t), AS_OF)


def test_out_of_order_events_still_give_correct_state():
    t = build(ev("completed", "2026-11-05T09:00:00Z"),
              ev("created", "2026-11-01T09:00:00Z"))
    task = only(t)
    assert task.done and task.created_at is not None


def test_iter_overdue_reports_days_overdue():
    t = build(ev("created", "2026-11-01T09:00:00Z"))
    rows = list(iter_overdue(t.tasks(), AS_OF))
    assert len(rows) == 1
    assert rows[0]["days_overdue"] == 19
