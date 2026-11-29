import pytest
from fastapi.testclient import TestClient

from analytics_service.main import app

TOKEN = "test-token"
AUTH = {"X-Service-Token": TOKEN}


@pytest.fixture(autouse=True)
def token(monkeypatch):
    monkeypatch.setenv("ANALYTICS_SERVICE_TOKEN", TOKEN)


@pytest.fixture
def client():
    return TestClient(app, raise_server_exceptions=False)


def task(**kw):
    base = {"task_id": "T", "project_id": "P1", "status": "todo",
            "created_at": "2026-11-01T00:00:00Z"}
    base.update(kw)
    return base


def payload(tasks):
    return {"org_id": "org1", "as_of": "2026-11-29", "tasks": tasks}


TASKS = [
    task(task_id="T1", status="done", completed_at="2026-11-03T00:00:00Z",
         due_date="2026-11-05", assignee_id="U1"),
    task(task_id="T2", created_at="2026-11-02T00:00:00Z", due_date="2026-11-20",
         assignee_id="U1", estimate_hours=4),
    task(task_id="T3", project_id="P2", status="in_progress",
         created_at="2026-11-10T00:00:00Z", due_date="2026-12-15",
         assignee_id="U1", estimate_hours=6),
    task(task_id="T4", project_id="P2", status="done",
         completed_at="2026-11-06T00:00:00Z", due_date="2026-11-05", assignee_id="U2"),
]


def test_health_needs_no_auth(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_ready_ok_and_not_ready_without_token(client, monkeypatch):
    assert client.get("/ready").status_code == 200
    monkeypatch.delenv("ANALYTICS_SERVICE_TOKEN")
    assert client.get("/ready").status_code == 503


def test_missing_token_is_401(client):
    r = client.post("/v1/analytics/cycle-time", json=payload([]))
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "http_error"


def test_wrong_token_is_401(client):
    r = client.post("/v1/analytics/cycle-time", json=payload([]),
                    headers={"X-Service-Token": "nope"})
    assert r.status_code == 401


def test_service_unconfigured_is_503(client, monkeypatch):
    monkeypatch.delenv("ANALYTICS_SERVICE_TOKEN")
    r = client.post("/v1/analytics/cycle-time", json=payload([]), headers=AUTH)
    assert r.status_code == 503


def test_project_health(client):
    r = client.post("/v1/analytics/project-health", json=payload(TASKS), headers=AUTH)
    assert r.status_code == 200
    projects = {p["project_id"]: p for p in r.json()["projects"]}
    assert projects["P1"]["health"] == "critical" and projects["P1"]["overdue"] == 1
    assert projects["P2"]["health"] == "healthy"


def test_workload(client):
    r = client.post("/v1/analytics/workload", json=payload(TASKS), headers=AUTH)
    u1 = r.json()["assignees"][0]
    assert u1 == {"assignee_id": "U1", "open_tasks": 2,
                  "open_estimate_hours": 10.0, "overdue": 1}


def test_cycle_time(client):
    r = client.post("/v1/analytics/cycle-time", json=payload(TASKS), headers=AUTH)
    body = r.json()
    assert body["completed_tasks"] == 2
    assert body["avg_hours"] == 84.0 and body["p90_hours"] == 120.0


def test_delivery_on_time_rate(client):
    r = client.post("/v1/analytics/delivery", json=payload(TASKS), headers=AUTH)
    body = r.json()
    assert sum(w["completed"] for w in body["weeks"]) == 2
    assert body["on_time_rate"] == 0.5


def test_empty_task_list_is_valid(client):
    r = client.post("/v1/analytics/cycle-time", json=payload([]), headers=AUTH)
    assert r.status_code == 200 and r.json()["avg_hours"] is None


def test_invalid_status_is_422_and_does_not_echo_input(client):
    r = client.post("/v1/analytics/workload",
                    json=payload([task(status="secret-value")]), headers=AUTH)
    assert r.status_code == 422
    assert "secret-value" not in r.text
    assert r.json()["error"]["code"] == "validation_error"


def test_completed_before_created_is_422(client):
    bad = task(status="done", completed_at="2026-10-01T00:00:00Z")
    r = client.post("/v1/analytics/cycle-time", json=payload([bad]), headers=AUTH)
    assert r.status_code == 422


def test_done_without_completed_at_is_422(client):
    r = client.post("/v1/analytics/cycle-time",
                    json=payload([task(status="done")]), headers=AUTH)
    assert r.status_code == 422


def test_request_id_is_echoed(client):
    r = client.get("/health", headers={"X-Request-ID": "abc-123"})
    assert r.headers["X-Request-ID"] == "abc-123"
