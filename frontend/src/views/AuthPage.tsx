import { Suspense } from 'react';
import { AUTH_LABELS, AUTH_MODE } from '@/constants';
import { AuthForm } from '@/features/auth/AuthForm';
import type { AuthMode } from '@/types/auth';

const AUTH_PAGE_COPY = {
  [AUTH_MODE.LOGIN]: { title: AUTH_LABELS.loginTitle, subtitle: AUTH_LABELS.loginSubtitle },
  [AUTH_MODE.SIGNUP]: { title: AUTH_LABELS.signupTitle, subtitle: AUTH_LABELS.signupSubtitle },
} as const;

interface AuthPageProps {
  mode: AuthMode;
}

export function AuthPage({ mode }: AuthPageProps) {
  const { title, subtitle } = AUTH_PAGE_COPY[mode];

  return (
    <>
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="mb-6 mt-1 text-sm text-muted">{subtitle}</p>
      {/* AuthForm reads ?next=, a runtime value, so it streams behind Suspense. */}
      <Suspense>
        <AuthForm mode={mode} />
      </Suspense>
    </>
  );
}
