import { FileText } from 'lucide-react';
import { COMMON_LABELS } from '@/constants';
import { cn } from '@/utils';

interface BrandMarkProps {
  className?: string;
  iconClassName?: string;
}

// Logo tile + app name, as shown in the landing header, auth pages and sidebar.
export function BrandMark({ className, iconClassName = 'size-8' }: BrandMarkProps) {
  return (
    <span className={cn('flex items-center gap-2 font-semibold', className)}>
      <span
        className={cn(
          'grid place-items-center rounded-lg bg-accent text-accent-foreground',
          iconClassName,
        )}
      >
        <FileText className="size-4" />
      </span>
      {COMMON_LABELS.appName}
    </span>
  );
}
