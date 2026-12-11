'use client';

import { Ellipsis, MessageSquare, Trash } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/Menu';
import { ROUTE_BUILDERS, ROUTES, SHELL_LABELS } from '@/constants';
import { useDeleteChat } from '@/hooks/chat/useChats';
import type { ChatSummary } from '@/types/chat';
import { cn } from '@/utils';

interface ChatListItemProps {
  chat: ChatSummary;
  isActive: boolean;
}

export function ChatListItem({ chat, isActive }: ChatListItemProps) {
  const router = useRouter();
  const { mutate: deleteChat } = useDeleteChat();

  function handleDelete() {
    deleteChat(chat.id, {
      // Deleting the open chat leaves nothing to show, so start a new one.
      onSuccess: () => {
        if (isActive) router.replace(ROUTES.newChat);
      },
      onError: () => toast.error(SHELL_LABELS.deleteChatFailed),
    });
  }

  return (
    <li className="group relative">
      <Link
        href={ROUTE_BUILDERS.chat(chat.id)}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'flex items-center gap-2.5 rounded-lg py-2 pl-2.5 pr-9 text-sm hover:bg-surface-muted',
          isActive && 'bg-surface-muted font-medium',
        )}
      >
        <MessageSquare className="size-4 shrink-0 text-muted" aria-hidden />
        <span className="truncate">{chat.title}</span>
      </Link>
      <Menu>
        <MenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 focus-visible:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
            data-testid="chat-actions-btn"
            aria-label={SHELL_LABELS.chatActions(chat.title)}
          >
            <Ellipsis />
          </Button>
        </MenuTrigger>
        <MenuContent>
          <MenuItem destructive onSelect={handleDelete}>
            <Trash /> {SHELL_LABELS.deleteChat}
          </MenuItem>
        </MenuContent>
      </Menu>
    </li>
  );
}
