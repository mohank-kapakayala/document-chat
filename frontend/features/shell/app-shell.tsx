"use client";

import { Ellipsis, FileText, LogOut, Menu as MenuIcon, MessageSquare, SquarePen, Trash, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { Spinner } from "@/components/ui/spinner";
import { useLogout, useMe } from "@/features/auth/queries";
import { useChats, useDeleteChat } from "@/features/chat/queries";
import { cn } from "@/lib/utils";

/**
 * Authenticated shell. The session check here is for UX only. Every API call
 * is authorized by the backend, and a 401 anywhere sends the user to /login
 * (see app/providers.tsx).
 */
export function AppShell({ children }: { children: ReactNode }) {
  const me = useMe();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (me.isPending || me.isError) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner label="Checking your session" className="size-5 text-muted" />
      </div>
    );
  }

  return (
    <div className="flex h-full">
      {mobileOpen ? (
        <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setMobileOpen(false)} aria-hidden />
      ) : null}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-border bg-surface transition-transform md:static md:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Main navigation"
        // Close the mobile drawer whenever a link inside it is followed.
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) setMobileOpen(false);
        }}
      >
        <Sidebar
          userName={me.data.name}
          userEmail={me.data.email}
          onClose={() => setMobileOpen(false)}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-border px-3 py-2 md:hidden">
          <Button variant="ghost" size="icon-sm" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
            <MenuIcon />
          </Button>
          <span className="text-sm font-semibold">DocChat</span>
        </div>
        <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      </div>
    </div>
  );
}

function Sidebar({
  userName,
  userEmail,
  onClose,
}: {
  userName: string;
  userEmail: string;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const chats = useChats();
  const deleteChat = useDeleteChat();
  const logout = useLogout();

  const navItem = (href: string, label: string, icon: ReactNode, active: boolean) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-surface-muted [&_svg]:size-4",
        active && "bg-surface-muted font-medium",
      )}
    >
      {icon}
      {label}
    </Link>
  );

  return (
    <>
      <div className="flex items-center justify-between px-4 py-3.5">
        <Link href="/chat" className="flex items-center gap-2 font-semibold">
          <span className="grid size-7 place-items-center rounded-lg bg-accent text-accent-foreground">
            <FileText className="size-4" />
          </span>
          DocChat
        </Link>
        <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={onClose} aria-label="Close navigation">
          <X />
        </Button>
      </div>

      <nav className="space-y-0.5 px-2">
        {navItem("/chat", "New chat", <SquarePen />, pathname === "/chat")}
        {navItem("/documents", "Documents", <FileText />, pathname.startsWith("/documents"))}
      </nav>

      <div className="mt-6 flex min-h-0 flex-1 flex-col">
        <h2 className="px-4 pb-1 text-xs font-medium uppercase tracking-wide text-muted">Chats</h2>
        <ul className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
          {chats.isPending ? (
            <li className="px-2.5 py-2">
              <Spinner className="text-muted" />
            </li>
          ) : chats.data?.length === 0 ? (
            <li className="px-2.5 py-2 text-sm text-muted">No chats yet</li>
          ) : (
            chats.data?.map((c) => {
              const href = `/chat/${c.id}`;
              const active = pathname === href;
              return (
                <li key={c.id} className="group relative">
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg py-2 pl-2.5 pr-9 text-sm hover:bg-surface-muted",
                      active && "bg-surface-muted font-medium",
                    )}
                  >
                    <MessageSquare className="size-4 shrink-0 text-muted" aria-hidden />
                    <span className="truncate">{c.title}</span>
                  </Link>
                  <Menu>
                    <MenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 focus-visible:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
                        aria-label={`Actions for chat ${c.title}`}
                      >
                        <Ellipsis />
                      </Button>
                    </MenuTrigger>
                    <MenuContent>
                      <MenuItem
                        destructive
                        onSelect={() =>
                          deleteChat.mutate(c.id, {
                            onSuccess: () => {
                              if (active) router.replace("/chat");
                            },
                            onError: () => toast.error("Couldn't delete the chat."),
                          })
                        }
                      >
                        <Trash /> Delete chat
                      </MenuItem>
                    </MenuContent>
                  </Menu>
                </li>
              );
            })
          )}
        </ul>
      </div>

      <div className="flex items-center gap-2 border-t border-border px-3 py-3">
        <div className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-medium text-accent">
          {userName.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{userName}</p>
          <p className="truncate text-xs text-muted">{userEmail}</p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => logout.mutate()}
          loading={logout.isPending}
          aria-label="Sign out"
        >
          {logout.isPending ? null : <LogOut />}
        </Button>
      </div>
    </>
  );
}
