'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { AlertDialog, AlertDialogCancel, AlertDialogContent } from '@/components/ui/Dialog';
import { Field } from '@/components/ui/Field';
import { COMMON_LABELS, DELETE_ACCOUNT_LABELS } from '@/constants';
import { useDeleteAccount } from '@/hooks/auth/useAuth';
import { ApiError } from '@/utils/errors';

interface DeleteAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const FORM_ID = 'delete-account-form';

// Deleting an account removes everything in it, so it says so and asks for the password.
export function DeleteAccountDialog({ open, onOpenChange }: DeleteAccountDialogProps) {
  const { mutate: deleteAccount, isPending, error, reset } = useDeleteAccount();
  const [password, setPassword] = useState('');

  function handleOpenChange(next: boolean) {
    if (!next) {
      setPassword('');
      reset();
    }
    onOpenChange(next);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (password) deleteAccount(password);
  }

  const errorMessage = error
    ? error instanceof ApiError
      ? error.message
      : DELETE_ACCOUNT_LABELS.failed
    : undefined;

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent
        title={DELETE_ACCOUNT_LABELS.title}
        description={
          <>
            <p>{DELETE_ACCOUNT_LABELS.removes}</p>
            <ul className="list-disc space-y-0.5 pl-5">
              <li>{DELETE_ACCOUNT_LABELS.documents}</li>
              <li>{DELETE_ACCOUNT_LABELS.chats}</li>
            </ul>
            <p className="font-medium text-foreground">{DELETE_ACCOUNT_LABELS.cannotUndo}</p>
            <form id={FORM_ID} onSubmit={handleSubmit} className="pt-2 text-foreground">
              <Field
                label={DELETE_ACCOUNT_LABELS.password}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                hint={DELETE_ACCOUNT_LABELS.passwordHint}
                error={errorMessage}
                data-testid="delete-account-password-input"
              />
            </form>
          </>
        }
      >
        <AlertDialogCancel asChild>
          <Button variant="secondary" data-testid="delete-account-cancel-btn">
            {COMMON_LABELS.cancel}
          </Button>
        </AlertDialogCancel>
        <Button
          type="submit"
          form={FORM_ID}
          variant="danger"
          loading={isPending}
          disabled={!password}
          data-testid="delete-account-confirm-btn"
        >
          {DELETE_ACCOUNT_LABELS.confirm}
        </Button>
      </AlertDialogContent>
    </AlertDialog>
  );
}
