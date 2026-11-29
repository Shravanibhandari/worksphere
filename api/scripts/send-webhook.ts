// Demo: npx tsx scripts/send-webhook.ts <organizationId> <taskId> <YYYY-MM-DD> [eventId]
import "dotenv/config";
import { signPayload } from "../src/integrations/signature.js";

async function main() {
  const [organizationId, taskId, dueDate, id = `evt-${Date.now()}`] = process.argv.slice(2);
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret || !dueDate) throw new Error("Set WEBHOOK_SECRET and pass organizationId taskId dueDate");
  const body = JSON.stringify({ id, type: "calendar.event.updated", data: { organizationId, taskId, dueDate } });
  const r = await fetch(`http://localhost:${process.env.PORT ?? 4000}/api/v1/webhooks/calendar`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-webhook-signature": signPayload(secret, Buffer.from(body)) },
    body,
  });
  console.log(r.status, await r.text());
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
