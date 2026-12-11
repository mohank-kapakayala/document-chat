import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/utils';

interface PageLoaderProps {
  // Announced to screen readers while the content loads.
  label: string;
  className?: string;
}

export function PageLoader({ label, className }: PageLoaderProps) {
  return (
    <div className={cn('flex flex-1 items-center justify-center', className)}>
      <Spinner label={label} className="size-5 text-muted" />
    </div>
  );
}
