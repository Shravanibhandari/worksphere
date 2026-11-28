// @vitest-environment node
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";
import { signSession } from "@/lib/session";

async function call(path: string, role?: "team_member" | "platform_admin") {
  const headers: Record<string, string> = {};
  if (role) {
    const token = await signSession({ userId: "u1", name: "T", role });
    headers.cookie = `ws_session=${token}`;
  }
  return middleware(new NextRequest(`http://localhost${path}`, { headers }));
}

describe("route protection middleware", () => {
  it("redirects anonymous visitors to /login and remembers where they wanted to go", async () => {
    const res = await call("/manager/projects");
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("next")).toBe("/manager/projects");
  });

  it("sends a member who opens /admin to /forbidden", async () => {
    const res = await call("/admin", "team_member");
    expect(new URL(res.headers.get("location")!).pathname).toBe("/forbidden");
  });

  it("lets a member open the member area", async () => {
    const res = await call("/member/tasks", "team_member");
    expect(res.headers.get("location")).toBeNull();
  });

  it("skips the login page for signed-in users", async () => {
    const res = await call("/login", "platform_admin");
    expect(new URL(res.headers.get("location")!).pathname).toBe("/admin");
  });

  it("treats a garbage cookie as signed out", async () => {
    const res = await middleware(
      new NextRequest("http://localhost/admin", { headers: { cookie: "ws_session=garbage" } }),
    );
    expect(new URL(res.headers.get("location")!).pathname).toBe("/login");
  });
});
