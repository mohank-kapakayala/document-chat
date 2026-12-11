import { LoaderCircle } from 'lucide-react';
import { cn } from '@/utils';

interface SpinnerProps {
  className?: string;
  // When set, the spinner is announced as a status; otherwise it is decorative.
  label?: string;
}

export function Spinner({ className, label }: SpinnerProps) {
  return (
    <LoaderCircle
      className={cn('size-4 animate-spin', className)}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'status' : undefined}
    />
  );
}
