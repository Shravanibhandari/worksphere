// @vitest-environment node
import { describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import { signSession, verifySession } from "@/lib/session";

const user = { userId: "u1", name: "Test User", role: "project_manager" as const };

describe("session tokens", () => {
  it("round-trips a signed session", async () => {
    const token = await signSession(user);
    expect(await verifySession(token)).toEqual(user);
  });

  it("rejects a missing token", async () => {
    expect(await verifySession(undefined)).toBeNull();
  });

  it("rejects a tampered token", async () => {
    const token = await signSession(user);
    const tampered = token.slice(0, -3) + (token.endsWith("aaa") ? "bbb" : "aaa");
    expect(await verifySession(tampered)).toBeNull();
  });

  it("rejects a token signed with a different secret", async () => {
    const forged = await new SignJWT({ name: "Eve", role: "platform_admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("evil")
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("some-other-secret-some-other-secret-1234"));
    expect(await verifySession(forged)).toBeNull();
  });

  it("rejects an expired token", async () => {
    const expired = await new SignJWT({ name: "Old", role: "team_member" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("u9")
      .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
      .sign(new TextEncoder().encode(process.env.AUTH_SECRET!));
    expect(await verifySession(expired)).toBeNull();
  });

  it("rejects a token carrying an unknown role", async () => {
    const bad = await new SignJWT({ name: "X", role: "superuser" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("u2")
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(process.env.AUTH_SECRET!));
    expect(await verifySession(bad)).toBeNull();
  });
});
