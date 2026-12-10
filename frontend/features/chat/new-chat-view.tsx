"use client";

import { FileUp, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useDocuments } from "@/features/documents/queries";
import { Composer } from "./composer";
import { pendingFirstMessage, useCreateChat } from "./queries";
import { ScopePicker } from "./scope-picker";

export function NewChatView() {
  const router = useRouter();
  const params = useSearchParams();
  const { data: documents, isPending } = useDocuments();
  const createChat = useCreateChat();

  const preselected = params.get("doc");
  const [scope, setScope] = useState<string[]>(preselected ? [preselected] : []);
  const initialQuestion = params.get("q") ?? "";

  const readyDocs = (documents ?? []).filter((d) => d.activeVersionId);
  const inScope = scope.length ? readyDocs.filter((d) => scope.includes(d.id)) : readyDocs;
  const suggestions = inScope.flatMap((d) => d.suggestedQuestions.slice(0, 2)).slice(0, 4);

  async function start(question: string) {
    try {
      const chat = await createChat.mutateAsync(scope);
      pendingFirstMessage.set(chat.id, question);
      router.push(`/chat/${chat.id}`);
    } catch {
      toast.error("Couldn't start a chat. Please try again.");
    }
  }

  if (isPending) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner label="Loading" className="size-5 text-muted" />
      </div>
    );
  }

  const hasAnyDocs = (documents?.length ?? 0) > 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center justify-end border-b border-border px-4 py-2.5 sm:px-6">
        <ScopePicker documents={documents ?? []} value={scope} onChange={setScope} />
      </header>

      <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-10">
        {!hasAnyDocs ? (
          <div className="max-w-md text-center">
            <FileUp className="mx-auto size-10 text-muted" aria-hidden />
            <h1 className="mt-4 text-xl font-semibold">Start by uploading a document</h1>
            <p className="mt-2 text-sm text-muted">
              Upload contracts, policies, manuals or reports. Every answer will show
              exactly which page it came from.
            </p>
            <Button asChild className="mt-6">
              <Link href="/documents">Upload documents</Link>
            </Button>
          </div>
        ) : (
          <div className="w-full max-w-2xl text-center">
            <h1 className="text-2xl font-semibold">What do you want to know?</h1>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-sm text-muted">
              <ShieldCheck className="size-4" aria-hidden />
              Answers come only from your documents. If they don&apos;t say, I&apos;ll tell you.
            </p>
            {readyDocs.length === 0 ? (
              <p className="mt-6 text-sm text-warning">
                Your documents are still processing. You can ask once one is ready.
              </p>
            ) : suggestions.length > 0 ? (
              <ul className="mt-8 grid gap-2 sm:grid-cols-2">
                {suggestions.map((q) => (
                  <li key={q}>
                    <button
                      type="button"
                      onClick={() => void start(q)}
                      disabled={createChat.isPending}
                      className="h-full w-full rounded-xl border border-border bg-surface px-4 py-3 text-left text-sm hover:border-accent hover:bg-accent-soft disabled:opacity-50"
                    >
                      {q}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )}
      </div>

      <div className="px-4 pb-4 sm:px-6">
        <Composer
          key={initialQuestion}
          initialValue={initialQuestion}
          autoFocus
          onSend={(q) => void start(q)}
          isStreaming={false}
          disabledReason={
            createChat.isPending
              ? "Starting chat…"
              : readyDocs.length === 0
              ? hasAnyDocs
                ? "Waiting for a document to finish processing…"
                : "Upload a document to start asking questions."
              : undefined
          }
        />
      </div>
    </div>
  );
}
