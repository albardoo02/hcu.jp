import { useState } from "react";
import { Boxes, Github, Globe, HandHeart, Pin } from "lucide-react";
import { usePortfolio, type Repo, type Work } from "../data";
import { Loading, PageTitle, RepoCard, SectionTitle } from "../components/ui";

export function Projects() {
  const { data, error } = usePortfolio();
  return (
    <>
      <PageTitle eyebrow="Projects" title="作ったもの">
        Minecraft プラグイン、Web サービス、ブラウザ拡張、Android アプリなど。古いリポジトリは大体動きません。
      </PageTitle>
      {!data ? <Loading error={error} /> : (
        <div className="space-y-14">
          {data.works.length > 0 && <Works works={data.works} />}
          {data.pinned.length > 0 && (
            <section className="rise">
              <SectionTitle icon={<Pin className="size-4" />} sub="GitHub でピン留めしているリポジトリ">Pinned</SectionTitle>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {data.pinned.map((r) => <RepoCard key={r.url} r={r} showOwner={r.owner !== data.profile.login} />)}
              </div>
            </section>
          )}
          {data.contributedRepos && data.contributedRepos.length > 0 && <Contributed repos={data.contributedRepos} />}
        </div>
      )}
    </>
  );
}

function Works({ works }: { works: Work[] }) {
  return (
    <section className="rise">
      <SectionTitle icon={<Boxes className="size-4" />}>Works</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {works.map((w) => {
          const main = w.url ?? (w.repo && `https://github.com/${w.repo}`);
          return (
            <article key={w.name} className="card card-hover group relative flex flex-col p-5">
              {w.kind && <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-2">{w.kind}</p>}
              <h3 className="mt-1 text-lg font-bold text-fg">
                {main ? <a href={main} target="_blank" rel="noopener noreferrer" className="after:absolute after:inset-0 group-hover:text-accent">{w.name}</a> : w.name}
              </h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-fg-3">{w.description}</p>
              {w.tags && w.tags.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-1.5">
                  {w.tags.map((t) => <li key={t} className="rounded-md border border-line/15 bg-line/[0.03] px-2 py-0.5 text-[11px] text-fg-3">{t}</li>)}
                </ul>
              )}
              {(w.url || w.repo) && (
                <p className="relative z-10 mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-4">
                  {w.url && <a href={w.url} target="_blank" rel="noopener" className="flex items-center gap-1 hover:text-fg"><Globe className="size-3.5" />{w.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}</a>}
                  {w.repo && <a href={`https://github.com/${w.repo}`} target="_blank" rel="noopener" className="flex items-center gap-1 hover:text-fg"><Github className="size-3.5" />{w.repo}</a>}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function Contributed({ repos }: { repos: Repo[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? repos : repos.slice(0, 9);
  return (
    <section className="rise">
      <SectionTitle icon={<HandHeart className="size-4" />} sub={`コミット・PR などで関わった他のリポジトリ (${repos.length})`}>Contributed to</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((r) => <RepoCard key={r.url} r={r} showOwner />)}
      </div>
      {repos.length > 9 && (
        <button onClick={() => setAll(!all)} className="btn-ghost mt-3 w-full">{all ? "閉じる" : `すべて表示 (+${repos.length - 9})`}</button>
      )}
    </section>
  );
}
