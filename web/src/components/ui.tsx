import type { ComponentType, ReactNode } from "react";
import { ArrowUpRight, BookMarked, GitFork, Star } from "lucide-react";
import type { Repo } from "../data";

export const tzLabel = (tz: string) => {
  const off = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "shortOffset" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value;
  return off?.replace("GMT", "UTC") ?? tz;
};

/** 各ページの見出し */
export function PageTitle({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <header className="rise mb-10">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">{eyebrow}</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">{title}</h1>
      {children && <div className="mt-3 max-w-2xl text-sm leading-relaxed text-fg-3">{children}</div>}
    </header>
  );
}

export function SectionTitle({ icon, children, sub }: { icon?: ReactNode; children: ReactNode; sub?: string }) {
  return (
    <div className="mb-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-fg-3">{icon}{children}</h2>
      {sub && <p className="mt-1 text-xs text-fg-4">{sub}</p>}
    </div>
  );
}

export function Card({ title, sub, icon, children, id }: { title: string; sub?: string; icon?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="card rise scroll-mt-24 p-5 sm:p-6">
      <header className="mb-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-fg">{icon}{title}</h2>
        {sub && <p className="mt-0.5 text-xs text-fg-4">{sub}</p>}
      </header>
      {children}
    </section>
  );
}

export function Meta({ icon: I, children }: { icon: ComponentType<{ className?: string }>; children: ReactNode }) {
  return <li className="flex items-center gap-2.5"><I className="size-4 shrink-0 text-fg-4" /><span className="min-w-0 truncate">{children}</span></li>;
}

/** "@AzisabaNetwork" を GitHub へのリンクにする */
export function linkOrgs(text: string): ReactNode {
  return text.split(/(@[A-Za-z0-9-]+)/).map((s, i) =>
    s.startsWith("@") ? <a key={i} href={`https://github.com/${s.slice(1)}`} target="_blank" rel="noopener" className="font-semibold hover:text-accent">{s}</a> : s,
  );
}

export function XLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M18.9 2H22l-6.8 7.8L23 22h-6.2l-4.8-6.3L6.4 22H3.3l7.3-8.3L1 2h6.3l4.4 5.8L18.9 2Zm-1.1 18h1.7L6.3 3.9H4.5L17.8 20Z" />
    </svg>
  );
}

export function RepoCard({ r, showOwner }: { r: Repo; showOwner?: boolean }) {
  return (
    <a href={r.url} target="_blank" rel="noopener noreferrer" className="card card-hover group flex flex-col p-4">
      <span className="flex items-center gap-2">
        <BookMarked className="size-4 shrink-0 text-fg-4" />
        <span className="truncate font-semibold text-accent group-hover:text-fg">
          {showOwner && <span className="font-normal text-fg-4">{r.owner}/</span>}{r.name}
        </span>
        <ArrowUpRight className="ml-auto size-4 shrink-0 text-fg-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-fg" />
      </span>
      <span className="mt-2 line-clamp-2 flex-1 text-sm text-fg-4">{r.description ?? "—"}</span>
      <span className="mt-3 flex items-center gap-4 text-xs text-fg-4">
        {r.language && (
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: r.language.color }} />{r.language.name}</span>
        )}
        {r.stars > 0 && <span className="flex items-center gap-1"><Star className="size-3.5" />{r.stars}</span>}
        {r.forks > 0 && <span className="flex items-center gap-1"><GitFork className="size-3.5" />{r.forks}</span>}
      </span>
    </a>
  );
}

export function Loading({ error, blocks = [240, 160, 240] }: { error?: string; blocks?: number[] }) {
  if (error) return <p className="card p-6 text-center text-fg-3">{error}</p>;
  return (
    <div className="space-y-6">
      {blocks.map((h, i) => <div key={i} className="card animate-pulse" style={{ height: h }} />)}
    </div>
  );
}
