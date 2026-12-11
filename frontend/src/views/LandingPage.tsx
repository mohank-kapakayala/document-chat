import { Layers, Quote, ShieldCheck, Trash, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { BrandMark } from '@/components/ui/BrandMark';
import { Button } from '@/components/ui/Button';
import { LANDING_LABELS, LANDING_PILLARS, ROUTES } from '@/constants';

const PILLAR_ICONS: Record<(typeof LANDING_PILLARS)[number]['key'], LucideIcon> = {
  sourced: Quote,
  latestVersion: Layers,
  private: ShieldCheck,
  delete: Trash,
};

export function LandingPage() {
  return (
    <div className="min-h-full">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <BrandMark />
        <nav className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href={ROUTES.login}>{LANDING_LABELS.signIn}</Link>
          </Button>
          <Button asChild size="sm">
            <Link href={ROUTES.signup}>{LANDING_LABELS.getStarted}</Link>
          </Button>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-6">
        <section className="py-20 text-center sm:py-28">
          <h1 className="mx-auto max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
            {LANDING_LABELS.heroTitle}
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted">
            {LANDING_LABELS.heroDescription}
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Button asChild>
              <Link href={ROUTES.signup}>{LANDING_LABELS.createFreeAccount}</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href={ROUTES.login}>{LANDING_LABELS.signIn}</Link>
            </Button>
          </div>
        </section>

        <section className="grid gap-4 pb-24 sm:grid-cols-2">
          {LANDING_PILLARS.map(({ key, title, body }) => {
            const Icon = PILLAR_ICONS[key];
            return (
              <div key={key} className="rounded-2xl border border-border bg-surface p-6">
                <Icon className="size-5 text-accent" aria-hidden />
                <h2 className="mt-3 font-semibold">{title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{body}</p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
