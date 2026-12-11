'use client';

import { Menu as MenuIcon } from 'lucide-react';
import { useState, type MouseEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { COMMON_LABELS, SHELL_LABELS } from '@/constants';
import { useMe } from '@/hooks/auth/useAuth';
import { cn } from '@/utils';
import { Sidebar } from './Sidebar';

interface AppShellProps {
  children: ReactNode;
}

// Authenticated shell. Signed-out visitors are redirected by src/proxy.ts, every API
// call is authorized by the backend, and a 401 anywhere sends the user to /login (see
// providers/AppProviders.tsx). The page always renders, never waiting on the session
// check, so Next.js can prerender it and navigations stay instant; only the user footer
// waits for the current user.
export function AppShell({ children }: AppShellProps) {
  const { data: user } = useMe();
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  // Close the mobile drawer whenever a link inside it is followed.
  function handleSidebarClick(event: MouseEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest('a')) setIsMobileNavOpen(false);
  }

  return (
    <div className="flex h-full">
      {isMobileNavOpen ? (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setIsMobileNavOpen(false)}
          aria-hidden
        />
      ) : null}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-border bg-surface transition-transform md:static md:translate-x-0',
          isMobileNavOpen ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label={SHELL_LABELS.mainNavigation}
        onClick={handleSidebarClick}
      >
        <Sidebar user={user} onClose={() => setIsMobileNavOpen(false)} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-border px-3 py-2 md:hidden">
          <Button
            variant="ghost"
            size="icon-sm"
            data-testid="sidebar-open-btn"
            onClick={() => setIsMobileNavOpen(true)}
            aria-label={SHELL_LABELS.openNavigation}
          >
            <MenuIcon />
          </Button>
          <span className="text-sm font-semibold">{COMMON_LABELS.appName}</span>
        </div>
        <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      </div>
    </div>
  );
}
