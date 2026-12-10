import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/features/auth/auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">Welcome back</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Sign in to your documents.</p>
      {/* AuthForm reads ?next=, a runtime value, so it streams behind Suspense */}
      <Suspense>
        <AuthForm mode="login" />
      </Suspense>
    </>
  );
}
