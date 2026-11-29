from datetime import date

from test_overdue import build, ev
from worksphere_processing.metrics import summarize

AS_OF = date(2026, 11, 29)


def test_cycle_time_in_hours():
    t = build(ev("created", "2026-11-01T09:00:00Z"),
              ev("completed", "2026-11-05T15:30:00Z"))
    users = summarize(t, AS_OF)["users"]
    assert users[0]["avg_cycle_hours"] == 102.5
    assert users[0]["completed"] == 1


def test_same_task_id_in_two_orgs_stays_separate():
    t = build(
        ev("created", "2026-11-01T09:00:00Z", org="org1"),
        ev("completed", "2026-11-05T09:00:00Z", org="org1"),
        ev("created", "2026-11-01T09:00:00Z", org="org2"),
    )
    assert len(t) == 2
    projects = {(p["org_id"], p["project_id"]): p
                for p in summarize(t, AS_OF)["projects"]}
    assert projects[("org1", "P-1")]["overdue"] == 0
    assert projects[("org2", "P-1")]["overdue"] == 1
