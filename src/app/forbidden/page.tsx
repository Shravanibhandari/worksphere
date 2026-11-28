import Link from "next/link";
import { getSession, homePathFor } from "@/lib/auth-server";

export const metadata = { title: "No access" };

export default async function ForbiddenPage() {
  const session = await getSession();
  const backHref = session ? homePathFor(session.role) : "/login";
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <h1 className="text-2xl font-semibold">You don&apos;t have access to this page</h1>
      <p className="mt-2 text-slate-700">Your role does not include this area. Ask your organization owner if you need it.</p>
      <Link href={backHref} className="mt-6 inline-block text-ink underline focus-visible:ring-2 focus-visible:ring-ink">
        {session ? "Back to your workspace" : "Go to sign in"}
      </Link>
    </main>
  );
}
