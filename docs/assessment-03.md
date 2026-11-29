# Assessment 03: PostgreSQL data model

## Setup
From the project root: `docker compose up -d`. Then in `api`:

```
npm run migrate
npm run migrate:test
npm test
```

## Design decisions
- UUID primary keys. `citext` makes emails case-insensitive.
- Users are global. `memberships` links a user to an organization with a role.
- Tenant-owned tables carry `organization_id`. Composite foreign keys stop a row from pointing into another tenant.
- `organization_id` is repeated in child tables on purpose, so the database can enforce tenant ownership.
- Task milestone and parent task must be in the same project (migration 009).
- Team members and task assignees must be organization members (migration 009).
- A partial unique index allows one pending invitation per email per organization.
- `tasks.version` supports optimistic locking.
- `deleted_at` columns allow soft delete for projects, tasks and comments.
- `audit_events` stores changes as `jsonb`.
- `processed_events` has the idempotency key as primary key, for safe retries.

## Migrations
Numbered SQL files run in order. Each file runs in its own transaction and is recorded in `schema_migrations`, so re-running is safe. Applied files are never edited; a change gets a new file.

## Indexes
The main indexes follow the common queries (tasks by project and status, tasks by assignee and due date).
Evidence: `explain-tasks-by-project-status.txt` and `explain-tasks-by-assignee-due.txt`.

## Relationships
See `er-diagram.md`.

## Tests
`api/tests/db.constraints.test.ts` and `api/tests/db.integrity.test.ts`.

## Known limitations
- Two migration runs at the same moment are not locked against each other.
- Comment authors and audit actors reference users, not memberships, so history survives when a member leaves.
- `refresh_tokens.replaced_by` has no foreign key; token rotation belongs to Assessment 04.
