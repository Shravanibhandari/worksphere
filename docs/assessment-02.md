# Assessment 02: Node.js/Express core API

## Setup
Run from the project root (Docker Desktop must be running):

```
docker compose up -d
cd api
npm install
```
Copy `.env.example` to `.env` and set a long random `AUTH_SECRET`. Never commit `.env`. Then:

```
npm run migrate
npm run migrate:test
npm test
npm run dev
```
The API listens on the `PORT` in `.env` (4000 in the example).

## Demo with Postman
1. Import `docs/worksphere.postman_collection.json`.
2. In `api`, run `node scripts/dev-token.mjs` and paste the output into the collection variable `token`.
3. Run the folders from top to bottom.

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
