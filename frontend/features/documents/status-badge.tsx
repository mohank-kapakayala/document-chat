import { CircleCheck, CircleX, Clock } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import type { DocumentVersion } from "@/lib/contracts";
import { cn } from "@/lib/utils";

const LABELS = {
  queued: "Queued",
  parsing: "Reading pages",
  embedding: "Indexing",
  ready: "Ready",
  failed: "Failed",
} as const;

/** Status is always icon + text, never colour alone. */
export function StatusBadge({ version }: { version: DocumentVersion }) {
  const { status, progress } = version;
  const processing = status === "parsing" || status === "embedding";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium",
        status === "ready" && "bg-success-soft text-success",
        status === "failed" && "bg-danger-soft text-danger",
        (processing || status === "queued") && "bg-warning-soft text-warning",
      )}
    >
      {status === "ready" && <CircleCheck className="size-3.5" aria-hidden />}
      {status === "failed" && <CircleX className="size-3.5" aria-hidden />}
      {status === "queued" && <Clock className="size-3.5" aria-hidden />}
      {processing && <Spinner className="size-3.5" />}
      {LABELS[status]}
      {processing ? <span className="tabular-nums">{progress}%</span> : null}
    </span>
  );
}
