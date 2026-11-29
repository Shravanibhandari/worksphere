

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session";

const API_BASE_URL =
  process.env.API_BASE_URL ?? "http://localhost:4001/api/v1";

export async function POST() {
  const cookieStore = cookies();
  const refreshToken = cookieStore.get("ws_refresh_token")?.value;

  if (refreshToken) {
    try {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
      });
    } catch (error) {
      console.error("Backend logout failed:", String(error));
    }
  }

  const response = NextResponse.json({ data: { ok: true } });

  for (const name of [
    SESSION_COOKIE,
    "ws_access_token",
    "ws_refresh_token",
  ]) {
    response.cookies.set(name, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
  }

  return response;
}
