import { redirect } from "next/navigation";
import { getSession, homePathFor } from "@/lib/auth-server";

// "/" has no content of its own: send people to their workspace, or to the login page.
export default async function Home() {
  const session = await getSession();
  redirect(session ? homePathFor(session.role) : "/login");
}
