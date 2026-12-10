import { FileText } from "lucide-react";
import Link from "next/link";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-full flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8 flex items-center gap-2 text-lg font-semibold">
        <span className="grid size-8 place-items-center rounded-lg bg-accent text-accent-foreground">
          <FileText className="size-4" />
        </span>
        DocChat
      </Link>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8 shadow-sm">
        {children}
      </div>
      <p className="mt-6 max-w-sm text-center text-xs text-muted">
        Demo build: any email and password sign you in. Sample data stays in this browser tab,
        and nothing is sent to a server.
      </p>
    </main>
  );
}
