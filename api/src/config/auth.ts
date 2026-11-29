import "dotenv/config";

const secret = process.env.AUTH_SECRET ?? "";
if (!secret) throw new Error("AUTH_SECRET is required");
if (process.env.NODE_ENV === "production" && secret.length < 32) {
  throw new Error("AUTH_SECRET must be at least 32 characters in production");
}

export const authConfig = {
  key: new TextEncoder().encode(secret),
  accessTtl: process.env.ACCESS_TOKEN_TTL ?? "15m",
  refreshTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 7),
};
