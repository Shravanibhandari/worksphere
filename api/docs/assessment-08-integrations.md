# Assessment 08 - Third-party integrations

| Integration | Implementation | Real or mock |
|---|---|---|
| Email | `EmailProvider` interface; worker job `email-notifications` every minute | **Mock**: writes JSON files to `var/mail` |
| Object storage | `StorageProvider` interface; task attachments | **Local disk** (`var/uploads`), not a cloud service |
| Webhook | `POST /api/v1/webhooks/calendar`, HMAC-signed | Real verification; events come from `scripts/send-webhook.ts` |
| Payments | Not included: the project has no plans or subscriptions | - |

## Setup
```bash
cd api
# .env: add WEBHOOK_SECRET=<random string, 32+ characters>   (optional: STORAGE_DIR, MAIL_DIR)
npm run migrate            # applies 012_integrations.sql
npm run dev
npx tsx src/jobs/main.ts   # worker, second terminal
npx tsx scripts/send-webhook.ts <organizationId> <taskId> 2026-12-20 evt-1
```

## API
- `POST /api/v1/tasks/:id/attachments`: raw file body, headers `Content-Type` (PNG, JPEG, PDF, plain text) and `X-File-Name`; max 5 MB; owner, manager or member.
- `GET /api/v1/tasks/:id/attachments` and `GET /api/v1/tasks/:id/attachments/:attachmentId`: any member of the organization.
- `POST /api/v1/webhooks/calendar`: header `X-Webhook-Signature: t=<unix>,v1=<HMAC-SHA256 of "t.body">`.
  Body: `{"id","type":"calendar.event.updated","data":{"organizationId","taskId","dueDate"}}`.

## Design decisions
- Signature is checked on the raw bytes with a constant-time comparison; timestamps older than 5 minutes are rejected.
- Duplicate events: primary key `(provider, event_id)`, written in the same transaction as the task change. A failed event is not recorded, so the sender can retry.
- Email: one delivery row per notification, claimed with `FOR UPDATE SKIP LOCKED`; up to 5 attempts with growing delay; 10 s timeout; the delivery id is the idempotency key.
- Uploads: server-generated storage keys, type and content check, files removed if the database write fails, downloads always sent as attachments.

## Known limitations
- No real email or cloud storage provider is connected.
- Email is at-least-once; a real provider must honour the idempotency key.
- Only notifications from the last day are queued for email.
- Out-of-order webhook events are applied in arrival order.
- Webhook changes are audited but do not create notifications or realtime events.
- One shared webhook secret; no malware scanning of uploads; no attachment delete endpoint.
