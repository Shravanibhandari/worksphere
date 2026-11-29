# Assessment 04: Authentication and Authorization

## Setup
```
cd api
npm install
# .env: AUTH_SECRET (long random, >= 32 chars in production)
#       ACCESS_TOKEN_TTL=15m          (optional)
#       REFRESH_TOKEN_TTL_DAYS=7      (optional)
npm run migrate
npm run migrate:test
npm test
```
Never commit `.env`; only `.env.example` with placeholders.

## Endpoints (`/api/v1/auth`)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/login` | none (rate limited, 10 / 15 min) | email + password (+ optional `organizationId`) returns access and refresh token |
| POST | `/refresh` | refresh token | rotates the refresh token, returns a new pair |
| POST | `/logout` | refresh token | revokes that session (idempotent, 204) |
| POST | `/logout-all` | access token | revokes every session of the user |
| GET | `/me` | access token | returns the authenticated actor |

## Design
**Access token.** Short-lived JWT (15 min, HS256 pinned) with `sub`, `org`, `role`. Verified on every request by `authenticate`. The algorithm is pinned so `alg` tricks are rejected.

**Refresh token.** 32 random bytes (base64url). Only its SHA-256 hash is stored in `refresh_tokens`, so a database leak does not leak usable tokens. Each token is single use.

**Rotation and reuse detection.** `/refresh` runs in one transaction with `SELECT ... FOR UPDATE`; the old token is revoked and a new one issued in the same `family_id`. Replaying an already-used token revokes the whole family (the session) and returns `REFRESH_TOKEN_REUSED`. Two parallel refreshes with the same token are serialized by the row lock, so only one wins.

**Role freshness.** On refresh the role is re-read from `memberships`. A changed role takes effect at the next refresh; a removed member can no longer refresh (their family is revoked).

**Login hardening.** Unknown email and wrong password return the same error; a dummy bcrypt compare keeps response times similar. bcrypt cost 12. Login is rate limited.

**RBAC (server side).**
| Role | Tasks | Projects |
|---|---|---|
| owner, manager | read + write | read + write |
| member | read + write | read only |
| auditor | read only | read only |

Enforced in the services (`canWrite` / `canManage`), never only in the UI.

**Record-level tenant checks.**
- The organization comes only from the signed token, never from the request body or URL.
- Every repository query filters by `organization_id`, so another tenant's rows are not found and return **404** (not 403), which does not reveal that the record exists.
- Composite foreign keys (migration 009) stop a task from pointing at another org's project; the API maps this to `400 INVALID_REFERENCE`.

## Trade-offs and known limitations
- Access tokens are stateless, so they cannot be revoked before they expire (max 15 min). Chosen for simplicity and speed; the short TTL limits the window.
- A refresh token that is replayed by an honest client after a network retry also ends the session, so the user logs in again. Safer for theft detection; a short grace window could be added.
- Tokens are returned in the JSON body. For the browser app, storing the refresh token in an `HttpOnly; Secure; SameSite` cookie is the next hardening step (planned with the Next.js integration).
- Single-factor login only; no email verification, password reset or MFA yet.
- Authentication events (failed logins, reuse detection) are not yet written to the audit log.

## Tests
`tests/auth.test.ts` (11 tests): login, wrong password / unknown email, invalid input, tampered token, rotation, reuse detection, logout idempotency, login into foreign org, role change on refresh, removed member, logout-all.

`tests/tenant.isolation.test.ts` (13 tests): org B cannot read / update / list / create against org A's projects and tasks; body `organizationId` ignored; auditor and member restrictions; manager allowed; forged and expired tokens rejected.

Test run evidence: `docs/test-run-07.txt`.
