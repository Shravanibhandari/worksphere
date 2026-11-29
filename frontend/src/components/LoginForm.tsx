"use client"; // needs browser state (form values, errors), so it is a Client Component

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
import { loginSchema, type LoginInput } from "@/lib/schemas";
import { isRole, safeNextPath } from "@/lib/roles";
import { FormField } from "./FormField";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values: LoginInput) {
    setServerError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = await res.json();

      if (!res.ok) {
        const details = json?.error?.details as Record<string, string[]> | undefined;
        if (details?.email?.[0]) setError("email", { message: details.email[0] });
        if (details?.password?.[0]) setError("password", { message: details.password[0] });
        setServerError(json?.error?.message ?? "Could not sign you in. Try again.");
        return;
      }

      const role = json?.data?.role;
      if (!isRole(role)) {
        setServerError("Could not sign you in. Try again.");
        return;
      }
      router.push(safeNextPath(searchParams.get("next"), role));
      router.refresh();
    } catch {
      setServerError("Could not reach the server. Check your connection and try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4" aria-label="Sign in">
      {serverError ? (
        <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
          {serverError}
        </p>
      ) : null}
      <FormField
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <FormField
        label="Password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-md bg-ink px-4 py-2 font-medium text-white focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-ink disabled:opacity-60"
      >
        {isSubmitting ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
