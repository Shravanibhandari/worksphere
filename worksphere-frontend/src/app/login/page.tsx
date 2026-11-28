import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <h1 className="text-2xl font-semibold">Sign in to WorkSphere</h1>
      <p className="mb-6 mt-1 text-slate-700">Use the account your organization gave you.</p>
      <div className="rounded-md border border-line bg-white p-6">
        {/* useSearchParams() in LoginForm needs a Suspense boundary in the App Router */}
        <Suspense fallback={<p>Loading form...</p>}>
          <LoginForm />
        </Suspense>
      </div>
      <details className="mt-6 text-sm text-slate-700">
        <summary className="cursor-pointer">Demo accounts (mock login)</summary>
        <ul className="mt-2 list-disc pl-5">
          <li>admin@worksphere.test</li>
          <li>owner@worksphere.test</li>
          <li>manager@worksphere.test</li>
          <li>member@worksphere.test</li>
        </ul>
        <p className="mt-2">Password: the DEMO_PASSWORD value in your .env.local file.</p>
      </details>
    </main>
  );
}
