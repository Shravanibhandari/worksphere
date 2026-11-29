import { describe, expect, it } from "vitest";
import { loginSchema } from "@/lib/schemas";

describe("loginSchema", () => {
  it("accepts a valid login and trims the email", () => {
    const result = loginSchema.safeParse({ email: "  a@b.com ", password: "x" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe("a@b.com");
  });

  it("rejects an invalid email", () => {
    const result = loginSchema.safeParse({ email: "not-an-email", password: "x" });
    expect(result.success).toBe(false);
  });

  it("rejects empty and missing fields", () => {
    expect(loginSchema.safeParse({ email: "", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({}).success).toBe(false);
  });

  it("rejects absurdly long passwords", () => {
    expect(loginSchema.safeParse({ email: "a@b.com", password: "x".repeat(500) }).success).toBe(false);
  });
});
