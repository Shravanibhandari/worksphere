# Teams and invitations (Assessment 02)

## Endpoints
| Method | Path | Roles |
|---|---|---|
| GET | /api/v1/teams | any authenticated |
| POST | /api/v1/teams | owner, manager |
| GET | /api/v1/teams/:id/members | any authenticated |
| POST | /api/v1/teams/:id/members | owner, manager |
| GET | /api/v1/invitations | owner, manager |
| POST | /api/v1/invitations | owner, manager (manager: member/auditor only) |
| POST | /api/v1/invitations/:id/revoke | owner, manager (same limit) |
| POST | /api/v1/invitations/accept | the invited user |

## Design decisions
- Every query is scoped by organization_id from the token.
- Only the SHA-256 hash of an invitation token is stored. Expiry is 7 days.
- A partial unique index allows one pending invitation per email per organization.
- Accept locks the invitation row, so it cannot be used twice.

## Test
Run `npm test` inside `api`.

## Known limitations
- The token is returned in the API response; email delivery is not implemented yet.
- Authentication is temporary until Assessment 04.
