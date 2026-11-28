import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-2 text-slate-700">Check the address, or go back to the start.</p>
      <Link href="/" className="mt-6 inline-block underline focus-visible:ring-2 focus-visible:ring-ink">
        Go to start
      </Link>
    </main>
  );
}
