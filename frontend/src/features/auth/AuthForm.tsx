'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import {
  AUTH_LABELS,
  AUTH_MODE,
  COMMON_LABELS,
  ROUTE_BUILDERS,
  ROUTES,
  SEARCH_PARAMS,
} from '@/constants';
import { useLogin, useSignup } from '@/hooks/auth/useAuth';
import { credentialsSchema, signupSchema } from '@/types/auth';
import type { AuthFieldErrors, AuthMode } from '@/types/auth';
import { safeNextPath } from '@/utils';
import { getErrorMessage } from '@/utils/errors';

interface AuthFormProps {
  mode: AuthMode;
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const next = safeNextPath(useSearchParams().get(SEARCH_PARAMS.next));
  const login = useLogin();
  const signup = useSignup();
  const isLogin = mode === AUTH_MODE.LOGIN;
  const isPending = isLogin ? login.isPending : signup.isPending;

  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  // The other auth page keeps the same `next`, unless it is the default anyway.
  const switchModePath = isLogin ? ROUTES.signup : ROUTES.login;
  const switchModeHref =
    next === ROUTES.newChat ? switchModePath : ROUTE_BUILDERS.withNext(switchModePath, next);

  async function submitCredentials(values: Record<string, FormDataEntryValue>): Promise<boolean> {
    if (isLogin) {
      const parsed = credentialsSchema.safeParse(values);
      if (!parsed.success) {
        showFieldErrors(parsed.error);
        return false;
      }
      setFieldErrors({});
      await login.mutateAsync(parsed.data);
      return true;
    }

    const parsed = signupSchema.safeParse(values);
    if (!parsed.success) {
      showFieldErrors(parsed.error);
      return false;
    }
    setFieldErrors({});
    await signup.mutateAsync(parsed.data);
    return true;
  }

  function showFieldErrors(error: z.ZodError) {
    const errors = z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
    setFieldErrors({
      name: errors.name?.[0],
      email: errors.email?.[0],
      password: errors.password?.[0],
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    setFormError(null);

    try {
      const isSignedIn = await submitCredentials(
        Object.fromEntries(new FormData(event.currentTarget)),
      );
      if (isSignedIn) router.replace(next);
    } catch (error) {
      setFormError(getErrorMessage(error, COMMON_LABELS.genericError));
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError ? (
        <div role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
          {formError}
        </div>
      ) : null}

      {isLogin ? null : (
        <Field label={AUTH_LABELS.name} name="name" autoComplete="name" error={fieldErrors.name} />
      )}
      <Field
        label={AUTH_LABELS.email}
        name="email"
        type="email"
        autoComplete="email"
        error={fieldErrors.email}
      />
      <Field
        label={AUTH_LABELS.password}
        name="password"
        type="password"
        autoComplete={isLogin ? 'current-password' : 'new-password'}
        hint={isLogin ? undefined : AUTH_LABELS.passwordHint}
        error={fieldErrors.password}
      />

      <Button type="submit" className="w-full" loading={isPending} data-testid="auth-submit-btn">
        {isLogin ? AUTH_LABELS.signIn : AUTH_LABELS.createAccount}
      </Button>

      <p className="text-center text-sm text-muted">
        {isLogin ? AUTH_LABELS.newHere : AUTH_LABELS.alreadyHaveAccount}
        <Link href={switchModeHref} className="font-medium text-accent hover:underline">
          {isLogin ? AUTH_LABELS.createAnAccount : AUTH_LABELS.signIn}
        </Link>
      </p>
    </form>
  );
}
