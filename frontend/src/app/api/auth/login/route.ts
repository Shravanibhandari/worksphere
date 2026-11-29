import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api";
import { authenticate } from "@/lib/demo-users";
import { homePathFor } from "@/lib/roles";
import { loginSchema } from "@/lib/schemas";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, signSession } from "@/lib/session";

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse(400, "INVALID_JSON", "The request body must be valid JSON.", requestId);
    }

    // The server re-validates everything: the browser form is only a convenience.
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

    const user = await authenticate(parsed.data.email, parsed.data.password);
    if (!user) {
      return errorResponse(401, "INVALID_CREDENTIALS", "Email or password is incorrect.", requestId);
    }

    const token = await signSession({ userId: user.id, name: user.name, role: user.role });
    const response = NextResponse.json(
      { data: { role: user.role, redirectTo: homePathFor(user.role) } },
      { headers: { "x-request-id": requestId } },
    );
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true, // JavaScript in the browser cannot read this cookie
      sameSite: "lax", // not sent on cross-site POSTs (basic CSRF protection)
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    return response;
  } catch (err) {
    // Log details on the server only. The user gets a safe, generic message.
    console.error(JSON.stringify({ level: "error", requestId, route: "POST /api/auth/login", err: String(err) }));
    return errorResponse(500, "INTERNAL_ERROR", "Something went wrong on our side. Try again.", requestId);
  }
}
