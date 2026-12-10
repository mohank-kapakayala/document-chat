"use client";

import { AlertDialog as AD, Dialog as D } from "radix-ui";
import { X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

const overlay = "fixed inset-0 z-50 bg-black/40";
const panel =
  "fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-6 shadow-xl focus:outline-none";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({
  title,
  description,
  children,
  className,
  ...props
}: ComponentProps<typeof D.Content> & { title: string; description?: ReactNode }) {
  return (
    <D.Portal>
      <D.Overlay className={overlay} />
      <D.Content className={cn(panel, className)} {...props}>
        <D.Title className="text-base font-semibold">{title}</D.Title>
        {description ? (
          <D.Description className="mt-1.5 text-sm text-muted">{description}</D.Description>
        ) : (
          <D.Description className="sr-only">{title}</D.Description>
        )}
        <div className="mt-4">{children}</div>
        <D.Close className="absolute right-4 top-4 rounded-md p-1 text-muted hover:bg-surface-muted hover:text-foreground">
          <X className="size-4" />
          <span className="sr-only">Close</span>
        </D.Close>
      </D.Content>
    </D.Portal>
  );
}

/** For destructive confirmations: no close-on-outside-click, focus starts on Cancel. */
export const AlertDialog = AD.Root;
export const AlertDialogTrigger = AD.Trigger;
export const AlertDialogCancel = AD.Cancel;
export const AlertDialogAction = AD.Action;

export function AlertDialogContent({
  title,
  description,
  children,
}: {
  title: string;
  description: ReactNode;
  children: ReactNode;
}) {
  return (
    <AD.Portal>
      <AD.Overlay className={overlay} />
      <AD.Content className={panel}>
        <AD.Title className="text-base font-semibold">{title}</AD.Title>
        <AD.Description asChild>
          <div className="mt-2 space-y-2 text-sm text-muted">{description}</div>
        </AD.Description>
        <div className="mt-6 flex justify-end gap-2">{children}</div>
      </AD.Content>
    </AD.Portal>
  );
}
