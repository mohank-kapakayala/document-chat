'use client';

import { Check, ChevronDown, Layers } from 'lucide-react';
import { Checkbox, Popover } from 'radix-ui';
import { SCOPE_PICKER_LABELS } from '@/constants';
import type { DocumentItem } from '@/types/document';
import { isProcessing, isReady } from '@/utils/documents';

interface ScopePickerProps {
  documents: DocumentItem[];
  // Selected document ids; empty means all ready documents.
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}

function getScopeLabel(documents: DocumentItem[], selectedIds: string[]): string {
  if (selectedIds.length === 0) return SCOPE_PICKER_LABELS.allDocuments;
  if (selectedIds.length === 1) {
    return (
      documents.find((document) => document.id === selectedIds[0])?.name ??
      SCOPE_PICKER_LABELS.oneDocument
    );
  }
  return SCOPE_PICKER_LABELS.documentCount(selectedIds.length);
}

// Why a document can't be picked yet. A failed upload must not read as "processing".
function getUnavailableLabel(document: DocumentItem): string {
  return isProcessing(document) ? SCOPE_PICKER_LABELS.processing : SCOPE_PICKER_LABELS.failed;
}

// Which documents a chat answers from.
export function ScopePicker({ documents, value, onChange, disabled }: ScopePickerProps) {
  const selectedIds = new Set(value);

  function handleToggle(documentId: string) {
    const nextIds = new Set(selectedIds);
    if (nextIds.has(documentId)) nextIds.delete(documentId);
    else nextIds.add(documentId);
    onChange([...nextIds]);
  }

  return (
    <Popover.Root>
      <Popover.Trigger
        disabled={disabled}
        data-testid="scope-picker-trigger"
        className="inline-flex max-w-64 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
      >
        <Layers className="size-4 shrink-0 text-muted" aria-hidden />
        <span className="sr-only">{SCOPE_PICKER_LABELS.answeringFrom}</span>
        <span className="truncate">{getScopeLabel(documents, value)}</span>
        <ChevronDown className="size-4 shrink-0 text-muted" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          className="z-50 w-80 rounded-xl border border-border bg-surface p-2 shadow-lg"
        >
          <p className="px-2 pb-2 pt-1 text-xs text-muted">{SCOPE_PICKER_LABELS.description}</p>
          <button
            type="button"
            onClick={() => onChange([])}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-surface-muted"
          >
            <span className="grid size-4 place-items-center">
              {value.length === 0 ? <Check className="size-4 text-accent" /> : null}
            </span>
            {SCOPE_PICKER_LABELS.allReadyDocuments}
          </button>
          <div className="my-1 h-px bg-border" />
          <ul className="max-h-64 overflow-y-auto">
            {documents.map((document) => {
              const isDocumentReady = isReady(document);
              const checkboxId = `scope-${document.id}`;
              return (
                <li key={document.id}>
                  <label
                    htmlFor={checkboxId}
                    className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-surface-muted has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
                  >
                    <Checkbox.Root
                      id={checkboxId}
                      checked={selectedIds.has(document.id)}
                      onCheckedChange={() => handleToggle(document.id)}
                      disabled={!isDocumentReady}
                      className="grid size-4 shrink-0 place-items-center rounded border border-border-strong data-[state=checked]:border-accent data-[state=checked]:bg-accent"
                    >
                      <Checkbox.Indicator>
                        <Check className="size-3 text-accent-foreground" />
                      </Checkbox.Indicator>
                    </Checkbox.Root>
                    <span className="truncate">{document.name}</span>
                    {isDocumentReady ? null : (
                      <span className="ml-auto shrink-0 text-xs text-muted">
                        {getUnavailableLabel(document)}
                      </span>
                    )}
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
