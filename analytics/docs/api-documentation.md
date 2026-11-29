# WorkSphere Analytics API

FastAPI application version: 1.0.0

## Documentation URLs
- Swagger UI: /docs
- OpenAPI JSON: /openapi.json
- ReDoc: /redoc

## Authentication
Analytics endpoints require the X-Service-Token header.
- 401: Missing or invalid token
- 503: Service token not configured

## Endpoints
- GET /health — Health check
- GET /ready — Readiness check
- POST /v1/analytics/project-health — Project health metrics
- POST /v1/analytics/workload — Assignee workload metrics
- POST /v1/analytics/cycle-time — Cycle-time metrics
- POST /v1/analytics/delivery — Delivery metrics

## Request Schema
- org_id: Required string, 1–64 characters
- as_of: Required date
- tasks: Maximum 10,000 task records
- task_id and project_id: Required strings, 1–64 characters
- assignee_id: Optional string, maximum 64 characters
- status: todo, in_progress, or done
- created_at: Required datetime
- completed_at: Optional datetime
- due_date: Optional date
- estimate_hours: Optional number, 0–10,000

## Validation
- Completed tasks require completed_at.
- completed_at cannot be before created_at.
- Datetimes are normalized to UTC.
- Invalid requests return HTTP 422.

## Error Responses
- 401: Authentication failure
- 422: Request validation error
- 500: Unexpected internal error
- 503: Service not configured

## Request Tracking
X-Request-ID is accepted or generated automatically and returned in the response header.

## Versioning
Analytics routes use the /v1/ prefix. No rate limiter has been verified in this service.
