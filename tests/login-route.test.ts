// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/auth/login/route";

const PASSWORD = process.env.DEMO_PASSWORD ?? "ChangeMe123!";

function req(body: unknown, raw = false) {
  return new Request("http://localhost/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: raw ? (body as string) : JSON.stringify(body),
  });
}

describe("POST /api/auth/login", () => {
  it("signs in a valid user, sets a secure cookie and returns the redirect target", async () => {
    const res = await POST(req({ email: "manager@worksphere.test", password: PASSWORD }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toEqual({ role: "project_manager", redirectTo: "/manager" });
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("ws_session=");
    expect(cookie.toLowerCase()).toContain("httponly");
    expect(cookie.toLowerCase()).toContain("samesite=lax");
  });

  it("returns 400 with field details for invalid input", async () => {
    const res = await POST(req({ email: "nope", password: "" }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("VALIDATION_ERROR");
    expect(json.error.details.email).toBeDefined();
    expect(json.error.requestId).toBeTruthy();
  });

  it("returns 400 for a body that is not JSON", async () => {
    const res = await POST(req("{not json", true));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("INVALID_JSON");
  });

  it("returns the same generic 401 for a wrong password and an unknown email", async () => {
    const wrongPw = await POST(req({ email: "admin@worksphere.test", password: "wrong" }));
    const unknown = await POST(req({ email: "ghost@worksphere.test", password: PASSWORD }));
    expect(wrongPw.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect((await wrongPw.json()).error.message).toBe((await unknown.json()).error.message);
  });

  it("hides internal errors behind a safe 500 (failure path)", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const original = process.env.AUTH_SECRET;
    process.env.AUTH_SECRET = "short"; // makes signSession throw
    const res = await POST(req({ email: "admin@worksphere.test", password: PASSWORD }));
    process.env.AUTH_SECRET = original;
    expect(res.status).toBe(500);
    const text = JSON.stringify(await res.json());
    expect(text).toContain("INTERNAL_ERROR");
    expect(text).not.toContain("AUTH_SECRET");
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
