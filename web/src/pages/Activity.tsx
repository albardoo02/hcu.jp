import { BookMarked, CalendarDays, CircleDot, Clock, GitCommitHorizontal, GitPullRequest, Star, Users } from "lucide-react";
import { usePortfolio, type Data } from "../data";
import { Card, Loading, Meta, PageTitle, tzLabel } from "../components/ui";
import { ContributionArea, ContributionCalendar, CountUp, Donut, HourBars, useInView } from "../components/charts";

export function Activity() {
  const { data, error } = usePortfolio();
  return (
    <>
      <PageTitle eyebrow="Activity" title="GitHub での活動">
        GitHub API の実データから描いています。グラフにカーソルを合わせると詳細が見られます。
      </PageTitle>
      {!data ? <Loading error={error} /> : (
        <div className="space-y-6">
          <Overview d={data} />
          {data.calendar && (
            <Card title="Contribution Calendar" icon={<CalendarDays className="size-4" />} sub="過去 1 年">
              <ContributionCalendar days={data.calendar} />
            </Card>
          )}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Top Languages by Repo" sub="公開リポジトリの主要言語">
              <Donut data={data.langsByRepo} label="リポジトリ別の言語" />
            </Card>
            {data.langsByCommit && data.langsByCommit.length > 0 && (
              <Card title="Top Languages by Commit" sub="過去 1 年のコミット">
                <Donut data={data.langsByCommit} label="コミット別の言語" />
              </Card>
            )}
          </div>
          <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
            <Stats d={data} />
            {data.commitHours && (
              <Card title="Commits by Hour" sub={`${tzLabel(data.timezone)} · 直近 ${data.commitSample} コミット`}>
                <HourBars hours={data.commitHours} />
              </Card>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Overview({ d }: { d: Data }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const years = Math.floor((Date.now() - Date.parse(d.profile.createdAt)) / (365.25 * 864e5));
  return (
    <section ref={ref} className="card rise relative overflow-hidden p-5 sm:p-6">
      <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-accent/[0.08] blur-3xl" />
      <div className="relative grid gap-6 md:grid-cols-[minmax(0,240px)_1fr] md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-fg-4">GitHub Stats</p>
          {d.stats.contributions !== null && (
            <p className="mt-3">
              <span className="text-gradient font-mono text-5xl font-bold tabular-nums"><CountUp value={d.stats.contributions} start={seen} /></span>
              <span className="mt-1 block text-sm text-fg-3">contributions in the last year</span>
            </p>
          )}
          <ul className="mt-5 space-y-2 text-sm text-fg-2">
            <Meta icon={BookMarked}><b className="text-fg">{d.profile.publicRepos}</b> public repos</Meta>
            <Meta icon={Users}><b className="text-fg">{d.profile.followers}</b> followers · <b className="text-fg">{d.profile.following}</b> following</Meta>
            <Meta icon={Clock}>Joined GitHub <b className="text-fg">{years}</b> years ago</Meta>
          </ul>
        </div>
        {d.calendar ? <ContributionArea days={d.calendar} /> : <div className="h-8" />}
      </div>
    </section>
  );
}

function Stats({ d }: { d: Data }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const rows = [
    [Star, "Total Stars", d.stats.stars],
    [GitCommitHorizontal, "Commits", d.stats.commits],
    [GitPullRequest, "PRs", d.stats.prs],
    [CircleDot, "Issues", d.stats.issues],
    [BookMarked, "Contributed", d.stats.contributedTo],
  ].filter((r) => r[2] !== null) as [typeof Star, string, number][];
  return (
    <section ref={ref} className="card rise p-5 sm:p-6">
      <h2 className="text-base font-semibold text-fg">Stats</h2>
      <p className="mb-5 mt-0.5 text-xs text-fg-4">過去 1 年 (Stars は累計)</p>
      <dl className="grid grid-cols-2 gap-3">
        {rows.map(([I, label, v], i) => (
          <div key={label} className={`rounded-xl border border-line/10 bg-line/[0.03] p-3.5 ${i === 0 && rows.length % 2 === 1 ? "col-span-2" : ""}`}>
            <dt className="flex items-center gap-1.5 text-xs text-fg-4"><I className="size-3.5" />{label}</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-fg"><CountUp value={v} start={seen} /></dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
