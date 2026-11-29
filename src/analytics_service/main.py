"""FastAPI application: Assessment 06 analytics service."""
import logging
import uuid

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import calculations as calc
from .config import service_token
from .schemas import AnalyticsRequest
from .security import require_service_token

logging.basicConfig(level=logging.INFO, format="%(message)s")
log = logging.getLogger("analytics")

app = FastAPI(title="WorkSphere Analytics Service", version="1.0.0")


def _error(status, code, message, request, details=None):
    body = {"error": {"code": code, "message": message,
                      "request_id": getattr(request.state, "request_id", None)}}
    if details:
        body["error"]["details"] = details
    return JSONResponse(status_code=status, content=body)


@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    rid = (request.headers.get("x-request-id") or str(uuid.uuid4()))[:64]
    request.state.request_id = rid
    response = await call_next(request)
    response.headers["X-Request-ID"] = rid
    log.info('{"request_id":"%s","method":"%s","path":"%s","status":%d}',
             rid, request.method, request.url.path, response.status_code)
    return response


@app.exception_handler(StarletteHTTPException)
async def http_error(request, exc):
    return _error(exc.status_code, "http_error", str(exc.detail), request)


@app.exception_handler(RequestValidationError)
async def validation_error(request, exc):
    details = [{"field": ".".join(str(p) for p in e["loc"]), "message": e["msg"]}
               for e in exc.errors()]  # input values are never echoed back
    return _error(422, "validation_error", "request validation failed", request, details)


@app.exception_handler(Exception)
async def unexpected_error(request, exc):
    log.exception("unhandled error")
    return _error(500, "internal_error", "internal server error", request)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/ready")
def ready():
    if service_token() is None:
        return JSONResponse(status_code=503, content={"status": "not_ready"})
    return {"status": "ready"}


@app.post("/v1/analytics/project-health", dependencies=[Depends(require_service_token)])
def project_health(req: AnalyticsRequest):
    return {"org_id": req.org_id, "as_of": req.as_of,
            "projects": calc.project_health(req.tasks, req.as_of)}


@app.post("/v1/analytics/workload", dependencies=[Depends(require_service_token)])
def workload(req: AnalyticsRequest):
    return {"org_id": req.org_id, "as_of": req.as_of,
            "assignees": calc.workload(req.tasks, req.as_of)}


@app.post("/v1/analytics/cycle-time", dependencies=[Depends(require_service_token)])
def cycle_time(req: AnalyticsRequest):
    return {"org_id": req.org_id, **calc.cycle_time(req.tasks)}


@app.post("/v1/analytics/delivery", dependencies=[Depends(require_service_token)])
def delivery(req: AnalyticsRequest):
    return {"org_id": req.org_id, **calc.delivery(req.tasks)}
