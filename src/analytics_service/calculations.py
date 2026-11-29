"""Pure analytics functions (no web code), easy to unit test."""
import math
from collections import defaultdict
from statistics import mean, median


def is_overdue(task, as_of):
    return task.status != "done" and task.due_date is not None and task.due_date < as_of


def _health(overdue_rate):
    if overdue_rate < 0.10:
        return "healthy"
    if overdue_rate < 0.30:
        return "at_risk"
    return "critical"


def project_health(tasks, as_of):
    groups = defaultdict(list)
    for t in tasks:
        groups[t.project_id].append(t)
    out = []
    for pid, ts in sorted(groups.items()):
        total = len(ts)
        done = sum(t.status == "done" for t in ts)
        open_ = total - done
        overdue = sum(is_overdue(t, as_of) for t in ts)
        overdue_rate = overdue / open_ if open_ else 0.0
        out.append({
            "project_id": pid,
            "tasks_total": total,
            "done": done,
            "open": open_,
            "overdue": overdue,
            "completion_rate": round(done / total, 3),
            "overdue_rate": round(overdue_rate, 3),
            "health": _health(overdue_rate),
        })
    return out


def workload(tasks, as_of):
    groups = defaultdict(lambda: {"open": 0, "hours": 0.0, "overdue": 0})
    for t in tasks:
        if t.status == "done":
            continue
        g = groups[t.assignee_id]
        g["open"] += 1
        g["hours"] += t.estimate_hours or 0.0
        g["overdue"] += is_overdue(t, as_of)
    return [
        {"assignee_id": a, "open_tasks": g["open"],
         "open_estimate_hours": round(g["hours"], 2), "overdue": g["overdue"]}
        for a, g in sorted(groups.items(), key=lambda kv: (kv[0] is None, kv[0] or ""))
    ]


def _percentile(sorted_vals, p):
    k = max(0, math.ceil(p / 100 * len(sorted_vals)) - 1)
    return sorted_vals[k]


def cycle_time(tasks):
    hours = sorted(
        (t.completed_at - t.created_at).total_seconds() / 3600
        for t in tasks if t.status == "done" and t.completed_at is not None
    )
    if not hours:
        return {"completed_tasks": 0, "avg_hours": None, "median_hours": None, "p90_hours": None}
    return {
        "completed_tasks": len(hours),
        "avg_hours": round(mean(hours), 2),
        "median_hours": round(median(hours), 2),
        "p90_hours": round(_percentile(hours, 90), 2),
    }


def delivery(tasks):
    weeks = defaultdict(lambda: {"completed": 0, "on_time": 0, "with_due": 0})
    for t in tasks:
        if t.status != "done" or t.completed_at is None:
            continue
        iso = t.completed_at.isocalendar()
        w = weeks[f"{iso[0]}-W{iso[1]:02d}"]
        w["completed"] += 1
        if t.due_date is not None:
            w["with_due"] += 1
            w["on_time"] += t.completed_at.date() <= t.due_date
    with_due = sum(w["with_due"] for w in weeks.values())
    on_time = sum(w["on_time"] for w in weeks.values())
    return {
        "weeks": [{"week": k, "completed": v["completed"], "on_time": v["on_time"]}
                  for k, v in sorted(weeks.items())],
        "on_time_rate": round(on_time / with_due, 3) if with_due else None,
    }
