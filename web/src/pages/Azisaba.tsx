import { useState } from "react";
import { ArrowUpRight, Check, Copy, Gamepad2, Github } from "lucide-react";
import { usePortfolio, type Data } from "../data";
import { Loading, PageTitle, RepoCard } from "../components/ui";
import { CountUp, useInView } from "../components/charts";

export function Azisaba() {
  const { data, error } = usePortfolio();
  if (data && !data.org) return <PageTitle eyebrow="Azisaba" title="情報を取得できませんでした" />;
  return (
    <>
      <PageTitle eyebrow="Community" title="Azisaba Network">
        所属している Minecraft サーバー「アジ鯖」の紹介です。
      </PageTitle>
      {!data ? <Loading error={error} blocks={[480]} /> : <Promo org={data.org!} promo={data.promo} />}
    </>
  );
}

function Promo({ org, promo }: { org: NonNullable<Data["org"]>; promo: Data["promo"] }) {
  const [ref, seen] = useInView<HTMLElement>();
  const [copied, setCopied] = useState(false);
  const website = promo?.website ?? org.blog;

  async function copy() {
    if (!promo?.address) return;
    try { await navigator.clipboard.writeText(promo.address); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  }

  return (
    <section ref={ref} id="azisaba" className="rise relative overflow-hidden rounded-3xl border border-line/15 p-6 sm:p-10">
      <div className="promo-bg absolute inset-0 -z-10" />
      <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div>
          <div className="flex items-center gap-3">
            <img src={org.avatar} alt="" className="size-14 rounded-2xl ring-1 ring-line/15" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-promo">Member of</p>
              <p className="text-xl font-bold text-fg">{org.name}</p>
            </div>
          </div>
          <h2 className="mt-6 text-3xl font-extrabold leading-tight tracking-tight text-fg sm:text-4xl">
            {promo?.title ?? org.name}
          </h2>
          <div className="mt-4 space-y-1.5 text-fg-2">
            {(promo?.body ?? org.description ?? "").trim().split("\n").map((l, i) => <p key={i}>{l}</p>)}
          </div>

          {promo?.address && (
            <button onClick={copy}
              className="group mt-6 flex w-full max-w-sm items-center gap-3 rounded-2xl border border-emerald-400/20 bg-surface p-3 pl-4 text-left transition hover:border-emerald-400/40">
              <Gamepad2 className="size-5 shrink-0 text-promo" />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] text-fg-4">サーバーアドレス (Java Edition)</span>
                <span className="block truncate font-mono text-lg font-semibold text-fg">{promo.address}</span>
              </span>
              <span className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${copied ? "bg-emerald-400/20 text-promo" : "bg-line/5 text-fg-3 group-hover:text-fg"}`}>
                {copied ? <><Check className="size-3.5" />コピー済</> : <><Copy className="size-3.5" />コピー</>}
              </span>
            </button>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            {website && <a href={website} target="_blank" rel="noopener" className="btn bg-emerald-500 text-ink-950 hover:bg-emerald-400">公式サイト <ArrowUpRight className="size-4" /></a>}
            {promo?.discord && <a href={promo.discord} target="_blank" rel="noopener" className="btn-ghost">Discord</a>}
            <a href={org.url} target="_blank" rel="noopener" className="btn-ghost"><Github className="size-4" /> GitHub</a>
          </div>
        </div>

        <div>
          <div className="mb-4 flex items-baseline gap-2">
            <span className="font-mono text-4xl font-bold tabular-nums text-fg"><CountUp value={org.publicRepos} start={seen} /></span>
            <span className="text-sm text-fg-3">public repositories</span>
          </div>
          <div className="grid gap-3">
            {org.topRepos.slice(0, 4).map((r) => <RepoCard key={r.url} r={r} />)}
          </div>
        </div>
      </div>
    </section>
  );
}
