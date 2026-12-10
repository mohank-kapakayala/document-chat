"use client";

import { Check, ChevronDown, Layers } from "lucide-react";
import { Checkbox, Popover } from "radix-ui";
import type { DocumentItem } from "@/lib/contracts";

/** Which documents a chat answers from. Empty selection = all ready documents. */
export function ScopePicker({
  documents,
  value,
  onChange,
  disabled,
}: {
  documents: DocumentItem[];
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}) {
  const selected = new Set(value);
  const label =
    value.length === 0
      ? "All documents"
      : value.length === 1
        ? (documents.find((d) => d.id === value[0])?.name ?? "1 document")
        : `${value.length} documents`;

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange([...next]);
  };

  return (
    <Popover.Root>
      <Popover.Trigger
        disabled={disabled}
        className="inline-flex max-w-64 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
      >
        <Layers className="size-4 shrink-0 text-muted" aria-hidden />
        <span className="sr-only">Answering from: </span>
        <span className="truncate">{label}</span>
        <ChevronDown className="size-4 shrink-0 text-muted" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          className="z-50 w-80 rounded-xl border border-border bg-surface p-2 shadow-lg"
        >
          <p className="px-2 pb-2 pt-1 text-xs text-muted">
            Choose which documents this chat answers from.
          </p>
          <button
            type="button"
            onClick={() => onChange([])}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-surface-muted"
          >
            <span className="grid size-4 place-items-center">
              {value.length === 0 ? <Check className="size-4 text-accent" /> : null}
            </span>
            All ready documents
          </button>
          <div className="my-1 h-px bg-border" />
          <ul className="max-h-64 overflow-y-auto">
            {documents.map((d) => {
              const ready = !!d.activeVersionId;
              const id = `scope-${d.id}`;
              return (
                <li key={d.id}>
                  <label
                    htmlFor={id}
                    className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-surface-muted has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
                  >
                    <Checkbox.Root
                      id={id}
                      checked={selected.has(d.id)}
                      onCheckedChange={() => toggle(d.id)}
                      disabled={!ready}
                      className="grid size-4 shrink-0 place-items-center rounded border border-border-strong data-[state=checked]:border-accent data-[state=checked]:bg-accent"
                    >
                      <Checkbox.Indicator>
                        <Check className="size-3 text-accent-foreground" />
                      </Checkbox.Indicator>
                    </Checkbox.Root>
                    <span className="truncate">{d.name}</span>
                    {!ready ? <span className="ml-auto shrink-0 text-xs text-muted">processing</span> : null}
                  </label>
                </li>
              );
            })}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
