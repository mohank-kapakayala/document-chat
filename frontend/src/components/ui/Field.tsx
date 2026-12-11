import { Label } from 'radix-ui';
import { useId, type ComponentProps } from 'react';
import { cn } from '@/utils';

const INPUT_CLASS =
  'h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-invalid:border-danger';

interface FieldProps extends ComponentProps<'input'> {
  label: string;
  error?: string;
  hint?: string;
}

// Label + input + hint/error, wired up with aria attributes.
export function Field({ label, error, hint, className, id, ...props }: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  // An error replaces the hint, so only one of them describes the input.
  const renderHelpText = () => {
    if (error) {
      return (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      );
    }
    if (hint) {
      return (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      );
    }
    return null;
  };

  let describedBy: string | undefined;
  if (error) describedBy = errorId;
  else if (hint) describedBy = hintId;

  return (
    <div className="space-y-1.5">
      <Label.Root htmlFor={inputId} className="text-sm font-medium">
        {label}
      </Label.Root>
      <input
        id={inputId}
        className={cn(INPUT_CLASS, className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...props}
      />
      {renderHelpText()}
    </div>
  );
}
