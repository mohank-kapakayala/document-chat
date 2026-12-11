import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/utils';

interface SidebarNavLinkProps {
  href: string;
  label: string;
  icon: ReactNode;
  isActive: boolean;
}

export function SidebarNavLink({ href, label, icon, isActive }: SidebarNavLinkProps) {
  return (
    <Link
      href={href}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-surface-muted [&_svg]:size-4',
        isActive && 'bg-surface-muted font-medium',
      )}
    >
      {icon}
      {label}
    </Link>
  );
}
