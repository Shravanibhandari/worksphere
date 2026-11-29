# Assessment 02: Node.js/Express core API

## Setup
1. Start PostgreSQL.
2. In `api`, copy `.env.example` to `.env` and fill in the values. Never commit `.env`.
3. Run `npm install`, then apply migrations, then run `npm test`.
   Tests clear tables, so point them at a test database only.

## Design
Request flow: routes -> middleware (auth, validation) -> controller -> service (business rules, transactions) -> repository (SQL).
The milestones module handles requests directly in its routes file.

- Every query is scoped by the organization id in the token.
- Writes and their audit events share one transaction.
- Errors return a code, a safe message and a request id. No stack traces.
- Lists are paginated (`page`, `pageSize`).

## Endpoints (prefix /api/v1)
| Area | Endpoints |
|---|---|
| Organizations | POST /organizations, GET/PATCH /organizations/current, GET /organizations/current/members, PATCH/DELETE /organizations/current/members/:id |
| Invitations | GET/POST /invitations, POST /invitations/:id/revoke, POST /invitations/accept |
| Teams | GET/POST /teams, GET/POST /teams/:id/members |
| Projects | GET/POST /projects, GET/PATCH /projects/:id |
| Milestones | GET/POST /projects/:id/milestones |
| Tasks | GET/POST /tasks, GET/PATCH /tasks/:id |
| Comments | GET/POST /tasks/:id/comments, DELETE /tasks/:id/comments/:commentId |
| Activity | GET /activity, GET /tasks/:id/activity |

## Known limitations
- Authentication is temporary: the role is read from the token, so a role change or removal applies when the token expires. Assessment 04 addresses this.
- Invitation emails are not sent yet.
