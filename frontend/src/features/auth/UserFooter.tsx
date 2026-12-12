'use client';

import { Ellipsis, LogOut, UserX } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/Menu';
import { SHELL_LABELS } from '@/constants';
import { useLogout } from '@/hooks/auth/useAuth';
import type { User } from '@/types/auth';
import { DeleteAccountDialog } from './DeleteAccountDialog';

interface UserFooterProps {
  // Undefined while the session is still loading.
  user?: User;
}

// Signed-in user's avatar initial, name and email, with the sign-out button.
export function UserFooter({ user }: UserFooterProps) {
  const { mutate: logout, isPending } = useLogout();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  if (!user) {
    return (
      <div
        className="flex items-center gap-2 border-t border-border px-3 py-3"
        role="status"
        aria-label={SHELL_LABELS.checkingSession}
      >
        <div className="size-8 shrink-0 animate-pulse rounded-full bg-accent-soft" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="h-3 w-24 animate-pulse rounded bg-border" />
          <div className="h-2.5 w-32 animate-pulse rounded bg-border" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 border-t border-border px-3 py-3">
      <div className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-medium text-accent">
        {user.name.slice(0, 1).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{user.name}</p>
        <p className="truncate text-xs text-muted">{user.email}</p>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        data-testid="sign-out-btn"
        onClick={() => logout()}
        loading={isPending}
        aria-label={SHELL_LABELS.signOut}
      >
        {isPending ? null : <LogOut />}
      </Button>
      <Menu>
        <MenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            data-testid="account-actions-btn"
            aria-label={SHELL_LABELS.accountActions}
          >
            <Ellipsis />
          </Button>
        </MenuTrigger>
        <MenuContent>
          <MenuItem destructive onSelect={() => setIsDeleteDialogOpen(true)}>
            <UserX /> {SHELL_LABELS.deleteAccount}
          </MenuItem>
        </MenuContent>
      </Menu>
      <DeleteAccountDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen} />
    </div>
  );
}
