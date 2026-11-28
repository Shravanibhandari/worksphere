"use client"; // error boundaries must be Client Components

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  // The real error is NOT shown to the user (it could leak internals). Log it on the server instead.
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-slate-700">The page could not load. Try again in a moment.</p>
      <button onClick={reset} className="mt-6 w-fit rounded-md bg-ink px-4 py-2 text-white">
        Try again
      </button>
    </main>
  );
}
