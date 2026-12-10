import { FileText, Layers, Quote, ShieldCheck, Trash } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const PILLARS = [
  {
    icon: Quote,
    title: "Every answer is sourced",
    body: "Each claim links to the exact passage and page it came from. If your documents don't say, you're told so instead of getting a guess.",
  },
  {
    icon: Layers,
    title: "Always the latest version",
    body: "Upload a new version and answers switch to it as soon as it's processed. Older versions are never used.",
  },
  {
    icon: ShieldCheck,
    title: "Private by default",
    body: "Your documents and everything derived from them are visible only to you.",
  },
  {
    icon: Trash,
    title: "Delete means gone",
    body: "Deleting a document removes the file, every version, its index and its summary.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-full">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <span className="flex items-center gap-2 font-semibold">
          <span className="grid size-8 place-items-center rounded-lg bg-accent text-accent-foreground">
            <FileText className="size-4" />
          </span>
          DocChat
        </span>
        <nav className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/signup">Get started</Link>
          </Button>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-6">
        <section className="py-20 text-center sm:py-28">
          <h1 className="mx-auto max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
            Ask your documents. See where every answer comes from.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted">
            Upload contracts, policies, manuals and reports, including long PDFs full of
            tables, and get answers you can verify.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Button asChild>
              <Link href="/signup">Create a free account</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/login">Sign in</Link>
            </Button>
          </div>
        </section>

        <section className="grid gap-4 pb-24 sm:grid-cols-2">
          {PILLARS.map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-2xl border border-border bg-surface p-6">
              <Icon className="size-5 text-accent" aria-hidden />
              <h2 className="mt-3 font-semibold">{title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{body}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
