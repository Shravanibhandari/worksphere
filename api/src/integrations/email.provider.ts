import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

export type Email = { to: string; subject: string; text: string };
export interface EmailProvider {
  /** Must treat a repeated idempotencyKey as already sent. */
  send(email: Email, idempotencyKey: string): Promise<void>;
}

/** MOCK provider: writes each email to a JSON file instead of sending it. */
export const fileEmailProvider: EmailProvider = {
  async send(email, key) {
    const dir = process.env.MAIL_DIR ?? "var/mail";
    await mkdir(dir, { recursive: true });
    try {
      await writeFile(join(dir, `${key}.json`), JSON.stringify(email, null, 2), { flag: "wx" });
    } catch (e: any) {
      if (e.code !== "EEXIST") throw e;
    }
  },
};
