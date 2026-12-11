import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandMark } from '@/components/ui/BrandMark';
import { AUTH_LABELS, ROUTES } from '@/constants';

interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="flex min-h-full flex-col items-center justify-center px-4 py-12">
      <Link href={ROUTES.home} className="mb-8">
        <BrandMark className="text-lg" />
      </Link>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8 shadow-sm">
        {children}
      </div>
      <p className="mt-6 max-w-sm text-center text-xs text-muted">{AUTH_LABELS.previewNotice}</p>
    </main>
  );
}
