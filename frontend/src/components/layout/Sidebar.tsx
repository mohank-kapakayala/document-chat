'use client';

import { FileText, SquarePen, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';
import { Button } from '@/components/ui/Button';
import { BrandMark } from '@/components/ui/BrandMark';
import { Spinner } from '@/components/ui/Spinner';
import { ROUTE_BUILDERS, ROUTES, SHELL_LABELS } from '@/constants';
import { UserFooter } from '@/features/auth/UserFooter';
import { ChatListItem } from '@/features/chat/ChatListItem';
import { useChats } from '@/hooks/chat/useChats';
import type { User } from '@/types/auth';
import { SidebarNavLink } from './SidebarNavLink';

interface SidebarProps {
  // Undefined while the session is still loading.
  user?: User;
  onClose: () => void;
}

interface SidebarContentProps extends SidebarProps {
  // Current path, used to highlight the active link. Empty until the URL is known.
  pathname: string;
}

// usePathname() is request-time data on dynamic routes such as /chat/[chatId], so it is
// read inside Suspense. The prerendered fallback is the same sidebar with nothing
// highlighted, which keeps the static shell complete and navigations instant.
export function Sidebar(props: SidebarProps) {
  return (
    <Suspense fallback={<SidebarContent {...props} pathname="" />}>
      <SidebarWithPathname {...props} />
    </Suspense>
  );
}

function SidebarWithPathname(props: SidebarProps) {
  const pathname = usePathname();
  return <SidebarContent {...props} pathname={pathname} />;
}

function SidebarContent({ user, onClose, pathname }: SidebarContentProps) {
  const { data: chats, isPending } = useChats();

  const renderChatList = () => {
    if (isPending) {
      return (
        <li className="px-2.5 py-2">
          <Spinner className="text-muted" />
        </li>
      );
    }
    if (chats?.length === 0) {
      return <li className="px-2.5 py-2 text-sm text-muted">{SHELL_LABELS.noChats}</li>;
    }
    return chats?.map((chat) => (
      <ChatListItem
        key={chat.id}
        chat={chat}
        isActive={pathname === ROUTE_BUILDERS.chat(chat.id)}
      />
    ));
  };

  return (
    <>
      <div className="flex items-center justify-between px-4 py-3.5">
        <Link href={ROUTES.newChat}>
          <BrandMark iconClassName="size-7" />
        </Link>
        <Button
          variant="ghost"
          size="icon-sm"
          className="md:hidden"
          data-testid="sidebar-close-btn"
          onClick={onClose}
          aria-label={SHELL_LABELS.closeNavigation}
        >
          <X />
        </Button>
      </div>

      <nav className="space-y-0.5 px-2">
        <SidebarNavLink
          href={ROUTES.newChat}
          label={SHELL_LABELS.newChat}
          icon={<SquarePen />}
          isActive={pathname === ROUTES.newChat}
        />
        <SidebarNavLink
          href={ROUTES.documents}
          label={SHELL_LABELS.documents}
          icon={<FileText />}
          isActive={pathname.startsWith(ROUTES.documents)}
        />
      </nav>

      <div className="mt-6 flex min-h-0 flex-1 flex-col">
        <h2 className="px-4 pb-1 text-xs font-medium uppercase tracking-wide text-muted">
          {SHELL_LABELS.chats}
        </h2>
        <ul className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">{renderChatList()}</ul>
      </div>

      <UserFooter user={user} />
    </>
  );
}
