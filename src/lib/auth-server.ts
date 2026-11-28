import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { homePathFor, type Role } from "./roles";
import { SESSION_COOKIE, verifySession, type Session } from "./session";

/**
 * Used inside server layouts. The middleware already blocks bad requests; this is the
 * second lock on the door ("defence in depth") in case the middleware is ever misconfigured.
 */
export async function requireRole(role: Role): Promise<Session> {
  const session = await verifySession(cookies().get(SESSION_COOKIE)?.value);
  if (!session) redirect("/login");
  if (session.role !== role) redirect("/forbidden");
  return session;
}

export async function getSession(): Promise<Session | null> {
  return verifySession(cookies().get(SESSION_COOKIE)?.value);
}

export { homePathFor };
