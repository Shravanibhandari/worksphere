import { SignJWT } from "jose";
import { createHash, randomBytes } from "node:crypto";
import { authConfig } from "../../config/auth.js";

export function signAccessToken(userId: string, organizationId: string, role: string) {
  return new SignJWT({ org: organizationId, role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(authConfig.accessTtl)
    .sign(authConfig.key);
}

export const newRefreshToken = () => randomBytes(32).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
