# Assessment 4 - setup
npm i zod express-rate-limit        (zod may already be installed)
.env: AUTH_SECRET (>=32 chars in prod), ACCESS_TOKEN_TTL=15m, REFRESH_TOKEN_TTL_DAYS=7
Run migration 004_auth_refresh_tokens.sql on dev AND test DB, then re-run seed.
Apply APP-TS-CHANGES.txt to src/app.ts.

# Design decisions
- Access token: 15 min JWT (HS256 pinned); claims sub/org/role. Stateless, so revocation takes effect within the TTL (known limitation).
- Refresh token: 32 random bytes; only SHA-256 stored. Single use; rotation happens in one transaction with SELECT ... FOR UPDATE, so parallel refreshes serialize.
- Reuse detection: replaying a rotated token revokes the whole family (session).
- Role is re-read from the DB on each refresh; removed members lose access at next refresh.
- Login compares against a dummy hash for unknown emails (no user enumeration); rate limited 10 per 15 min per IP.
- Tenant comes from the signed token, never the request body. assertSameTenant returns 404 for foreign rows.
