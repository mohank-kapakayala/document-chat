"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ApiError } from "@/lib/errors";
import { credentialsSchema, signupSchema } from "@/lib/contracts";
import { safeNextPath } from "@/lib/utils";
import { useLogin, useSignup } from "./queries";

type Mode = "login" | "signup";
type FieldErrors = Partial<Record<"name" | "email" | "password", string>>;

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const next = safeNextPath(useSearchParams().get("next"));
  const login = useLogin();
  const signup = useSignup();
  const mutation = mode === "login" ? login : signup;

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (mutation.isPending) return;
    setFormError(null);

    const values = Object.fromEntries(new FormData(e.currentTarget));
    const parsed = (mode === "login" ? credentialsSchema : signupSchema).safeParse(values);
    if (!parsed.success) {
      const flat = z.flattenError(parsed.error).fieldErrors as Record<string, string[] | undefined>;
      setFieldErrors({
        name: flat.name?.[0],
        email: flat.email?.[0],
        password: flat.password?.[0],
      });
      return;
    }
    setFieldErrors({});

    try {
      if (mode === "login") await login.mutateAsync(parsed.data as z.infer<typeof credentialsSchema>);
      else await signup.mutateAsync(parsed.data as z.infer<typeof signupSchema>);
      router.replace(next);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Something went wrong. Please try again.",
      );
    }
  }

  const isLogin = mode === "login";

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError ? (
        <div role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
          {formError}
        </div>
      ) : null}

      {!isLogin ? (
        <Field label="Name" name="name" autoComplete="name" error={fieldErrors.name} />
      ) : null}
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        error={fieldErrors.email}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete={isLogin ? "current-password" : "new-password"}
        hint={isLogin ? undefined : "At least 10 characters."}
        error={fieldErrors.password}
      />

      <Button type="submit" className="w-full" loading={mutation.isPending}>
        {isLogin ? "Sign in" : "Create account"}
      </Button>

      <p className="text-center text-sm text-muted">
        {isLogin ? "New here? " : "Already have an account? "}
        <Link
          href={`${isLogin ? "/signup" : "/login"}${next !== "/chat" ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="font-medium text-accent hover:underline"
        >
          {isLogin ? "Create an account" : "Sign in"}
        </Link>
      </p>
    </form>
  );
}
