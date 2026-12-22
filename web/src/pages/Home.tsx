import { useEffect, useState } from "react";
import { ArrowRight, Building2, Clock, Github, Link2, MapPin } from "lucide-react";
import { usePortfolio, type Data } from "../data";
import { Link } from "../router";
import { Loading, Meta, XLogo, linkOrgs, tzLabel } from "../components/ui";

export function Home() {
  const { data, error } = usePortfolio();
  if (!data) return <Loading error={error} blocks={[320, 180]} />;
  return (
    <div className="space-y-16">
      <Hero d={data} />
      {data.skills.length > 0 && <Skills d={data} />}
      <Explore d={data} />
    </div>
  );
}

function Hero({ d }: { d: Data }) {
  const p = d.profile;
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t); }, []);
  const time = now.toLocaleTimeString("ja-JP", { timeZone: d.timezone, hour: "2-digit", minute: "2-digit" });
  const blog = p.blog && (p.blog.startsWith("http") ? p.blog : `https://${p.blog}`);

  return (
    <section className="rise grid items-center gap-10 md:grid-cols-[260px_1fr] md:gap-14">
      <div className="relative mx-auto aspect-square w-44 sm:w-56 md:w-full md:max-w-[260px]">
        <div className="avatar-ring absolute -inset-[3px] rounded-full" />
        <img src={p.avatar} alt="" className="relative aspect-square w-full rounded-full border-4 border-page object-cover" />
      </div>

      <div>
        <p className="text-sm font-medium text-accent">Hello, I'm</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-fg sm:text-5xl">{p.name}</h1>
        <p className="mt-1 text-lg text-fg-4">@{p.login}</p>
        {p.bio && <p className="mt-4 text-fg-2">{p.bio}</p>}

        {d.about && (
          <div className="mt-5 max-w-2xl space-y-1.5 leading-relaxed text-fg-2">
            {d.about.trim().split("\n").map((l, i) => <p key={i}>{l}</p>)}
          </div>
        )}

        <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-fg-3">
          {p.company && <Meta icon={Building2}>{linkOrgs(p.company)}</Meta>}
          {p.location && <Meta icon={MapPin}>{p.location}</Meta>}
          <Meta icon={Clock}><span className="font-mono">{time}</span> <span className="text-fg-4">({tzLabel(d.timezone)})</span></Meta>
        </ul>

        <div className="mt-7 flex flex-wrap gap-3">
          <a href={p.url} target="_blank" rel="noopener noreferrer" className="btn-primary"><Github className="size-4" /> GitHub</a>
          {p.twitter && (
            <a href={`https://x.com/${p.twitter}`} target="_blank" rel="noopener noreferrer" className="btn-ghost"><XLogo className="size-4" /> @{p.twitter}</a>
          )}
          {blog && (
            <a href={blog} target="_blank" rel="noopener noreferrer" className="btn-ghost"><Link2 className="size-4" /> {p.blog!.replace(/^https?:\/\//, "").replace(/\/$/, "")}</a>
          )}
        </div>

        {d.orgs.length > 0 && (
          <div className="mt-7 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs text-fg-4">Organizations</span>
            {d.orgs.map((o) => (
              <a key={o.login} href={o.url} target="_blank" rel="noopener" title={o.name ?? o.login} className="transition hover:-translate-y-0.5">
                <img src={o.avatar} alt={o.login} className="size-8 rounded-lg ring-1 ring-line/15" />
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Skills({ d }: { d: Data }) {
  return (
    <section className="rise">
      <h2 className="mb-5 text-sm font-semibold uppercase tracking-[0.16em] text-fg-3">Skills</h2>
      <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {d.skills.map((g) => (
          <div key={g.label}>
            <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-fg-4">{g.label}</dt>
            <dd className="mt-2.5 flex flex-wrap gap-1.5">
              {g.items.map((i) => <span key={i} className="rounded-lg border border-line/10 bg-line/[0.03] px-2.5 py-1 text-xs text-fg-2">{i}</span>)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Explore({ d }: { d: Data }) {
  const items = [
    { href: "/projects", title: "Projects", body: "作ったもの・関わったリポジトリ", stat: `${d.works.length + d.pinned.length} projects` },
    { href: "/activity", title: "Activity", body: "GitHub の活動をグラフで", stat: d.stats.contributions !== null ? `${d.stats.contributions.toLocaleString()} contributions / year` : `${d.profile.publicRepos} public repos` },
    ...(d.org ? [{ href: "/azisaba", title: d.org.name, body: "Minecraft サーバー「アジ鯖」", stat: d.promo?.address ?? "Member" }] : []),
  ];
  return (
    <section className="rise grid gap-3 sm:grid-cols-3">
      {items.map((it) => (
        <Link key={it.href} href={it.href} className="card card-hover group p-5">
          <p className="flex items-center justify-between text-lg font-bold text-fg">
            {it.title}
            <ArrowRight className="size-4 text-fg-4 transition group-hover:translate-x-1 group-hover:text-fg" />
          </p>
          <p className="mt-1 text-sm text-fg-3">{it.body}</p>
          <p className="mt-4 font-mono text-xs text-accent">{it.stat}</p>
        </Link>
      ))}
    </section>
  );
}
