import { createHmac, timingSafeEqual } from "node:crypto";

export const TOLERANCE_SECONDS = 300;
const hmac = (secret: string, t: number, body: Buffer) =>
  createHmac("sha256", secret).update(`${t}.`).update(body).digest("hex");

export const signPayload = (secret: string, body: Buffer, t = Math.floor(Date.now() / 1000)) =>
  `t=${t},v1=${hmac(secret, t, body)}`;

/** Checks the HMAC over timestamp + raw body, and rejects old timestamps (replay protection). */
export function verifySignature(secret: string, body: Buffer, header: string, now = Math.floor(Date.now() / 1000)) {
  const m = /^t=(\d{1,12}),v1=([0-9a-f]{64})$/.exec(header);
  if (!m) return false;
  const t = Number(m[1]);
  if (Math.abs(now - t) > TOLERANCE_SECONDS) return false;
  return timingSafeEqual(Buffer.from(hmac(secret, t, body), "hex"), Buffer.from(m[2]!, "hex"));
}
