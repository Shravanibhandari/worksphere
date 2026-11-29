

import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api";
import { homePathFor, isRole } from "@/lib/roles";
import { loginSchema } from "@/lib/schemas";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSession,
} from "@/lib/session";

const API_BASE_URL =
  process.env.API_BASE_URL ?? "http://localhost:4001/api/v1";

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();

  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return errorResponse(
        400,
        "INVALID_JSON",
        "The request body must be valid JSON.",
        requestId,
      );
    }

    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(
        400,
        "VALIDATION_ERROR",
        "Check the highlighted fields and try again.",
        requestId,
        parsed.error.flatten().fieldErrors,
      );
    }

    const loginResponse = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
      cache: "no-store",
    });

    const session = await loginResponse.json();

    if (!loginResponse.ok) {
      return errorResponse(
        loginResponse.status,
        session?.error?.code ?? "INVALID_CREDENTIALS",
        session?.error?.message ?? "Email or password is incorrect.",
        requestId,
      );
    }

    const { accessToken, refreshToken } = session;

    if (!accessToken || !refreshToken) {
      return errorResponse(
        502,
        "INVALID_API_RESPONSE",
        "Authentication service returned an invalid response.",
        requestId,
      );
    }

    const meResponse = await fetch(`${API_BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });

    if (!meResponse.ok) {
      return errorResponse(
        502,
        "AUTH_VERIFICATION_FAILED",
        "Could not verify the authenticated user.",
        requestId,
      );
    }

    const me = await meResponse.json();
    const actor = me.actor;

    if (!actor || !isRole(actor.role) || !actor.userId) {
      return errorResponse(
        403,
        "INVALID_USER_ROLE",
        "This account does not have a supported role.",
        requestId,
      );
    }

    const token = await signSession({
      userId: actor.userId,
      name: parsed.data.email.split("@")[0],
      role: actor.role,
    });

    const response = NextResponse.json(
      {
        data: {
          role: actor.role,
          redirectTo: homePathFor(actor.role),
        },
      },
      { headers: { "x-request-id": requestId } },
    );

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    response.cookies.set("ws_access_token", accessToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 15 * 60,
    });

    response.cookies.set("ws_refresh_token", refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;
  } catch (err) {
    console.error(
      JSON.stringify({
        level: "error",
        requestId,
        route: "POST /api/auth/login",
        err: String(err),
      }),
    );

    return errorResponse(
      503,
      "AUTH_SERVICE_UNAVAILABLE",
      "Unable to connect to the authentication service. Please try again.",
      requestId,
    );
  }
}
