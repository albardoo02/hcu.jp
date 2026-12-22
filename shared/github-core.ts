/**
 * ポートフォリオ用の GitHub データ取得。functions/api/public/portfolio.ts (Pages Function) から使う。
 * Workers のランタイムで動くよう fetch と Intl だけに依存している。
 *
 * token があれば GraphQL でコントリビューション等も取得、無ければ REST の公開情報のみ。
 * token は fine-grained の「Public repositories (read-only)」だけにすること
 * (repo 権限付きだと非公開リポジトリのコミットまで集計・公開されてしまう)。
 */

export interface FetchOptions {
  /** GitHub のユーザー名 */
  login: string;
  /** 宣伝する Organization (省略可) */
  org?: string;
  /** コミット時間帯グラフのタイムゾーン */
  timezone: string;
  token?: string;
}

interface Ctx { token?: string; timezone: string; warn: (m: string) => void }

export interface Lang { name: string; color: string; value: number }
export interface Repo {
  name: string; owner: string; description: string | null; url: string;
  stars: number; forks: number; language: { name: string; color: string } | null;
}
export interface Portfolio {
  fetchedAt: string;
  /** 取得中に起きた問題 (ログ・診断用) */
  warnings?: string[];
  hasToken: boolean;
  profile: {
    login: string; name: string; avatar: string; url: string; bio: string | null;
    company: string | null; location: string | null; blog: string | null; twitter: string | null;
    createdAt: string; followers: number; following: number; publicRepos: number;
  };
  orgs: { login: string; name: string | null; avatar: string; url: string }[];
  stats: {
    stars: number; commits: number | null; prs: number | null; issues: number | null;
    contributedTo: number | null; contributions: number | null;
  };
  calendar: { date: string; count: number }[] | null;
  langsByRepo: Lang[];
  langsByCommit: Lang[] | null;
  commitHours: number[] | null;
  commitSample: number;
  pinned: Repo[];
  /** 他人・組織のリポジトリへの貢献 (トークンがあるときのみ、スター順) */
  contributedRepos: Repo[] | null;
  org: {
    login: string; name: string; description: string | null; avatar: string; url: string;
    blog: string | null; publicRepos: number; topRepos: Repo[];
  } | null;
}

// GraphQL が使えないとき用の、主要言語の色 (GitHub linguist 準拠)
const LANG_COLORS: Record<string, string> = {
  Java: "#b07219", Kotlin: "#A97BFF", Python: "#3572A5", "Jupyter Notebook": "#DA5B0B", PHP: "#4F5D95",
  TypeScript: "#3178c6", JavaScript: "#f1e05a", Shell: "#89e051", Vue: "#41b883", HTML: "#e34c26",
  CSS: "#563d7c", Go: "#00ADD8", Rust: "#dea584", C: "#555555", "C++": "#f34b7d", "C#": "#178600",
  Ruby: "#701516", Dockerfile: "#384d54", Lua: "#000080", Swift: "#F05138", Dart: "#00B4AB",
};
const color = (name: string, c?: string | null) => c ?? LANG_COLORS[name] ?? "#8b8b9a";


async function gh<T>(ctx: Ctx, path: string): Promise<T> {
  const token = ctx.token; // 並行するリクエストが途中で ctx.token を消しても判定できるよう保持
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      accept: "application/vnd.github+json",
      "user-agent": "hcu-portal",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    // トークンが無効 (期限切れ・再発行直後) なら以降はトークンなしで、組織のトークン制限ならこのリクエストだけトークンなしで取り直す
    if (token && res.status === 401) {
      if (ctx.token) ctx.warn("GITHUB_TOKEN が無効です (401) → トークンなしで取得");
      ctx.token = undefined;
      return gh<T>(ctx, path);
    }
    if (token && res.status === 403 && /personal access token/i.test(body.message ?? "")) {
      ctx.warn(`${path.split("?")[0]}: 組織がこのトークンを拒否 → トークンなしで取得 (${body.message})`);
      return gh<T>({ ...ctx, token: undefined }, path);
    }
    const reset = res.headers.get("x-ratelimit-remaining") === "0" ? ` (レート制限: ${new Date(Number(res.headers.get("x-ratelimit-reset")) * 1000).toLocaleTimeString("ja-JP")} に解除)` : "";
    throw new Error(`${path.split("?")[0]} → ${res.status} ${body.message ?? ""}${reset}`);
  }
  return res.json() as Promise<T>;
}

async function graphql<T>(ctx: Ctx, query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { authorization: `Bearer ${ctx.token}`, "content-type": "application/json", "user-agent": "hcu-portal" },
    body: JSON.stringify({ query, variables }),
  });
  const json = (await res.json().catch(() => ({}))) as { data?: T; errors?: { message: string; path?: string[] }[]; message?: string };
  const msg = json.errors?.map((e) => `${e.path?.join(".") ?? ""} ${e.message}`.trim()).join(" / ") ?? json.message ?? `HTTP ${res.status}`;
  if (!res.ok || !json.data) throw new Error(`GraphQL: ${msg}`);
  // fine-grained token では一部フィールドだけ権限エラーになることがある → 取れた分は使う
  if (json.errors) { ctx.warn(`GraphQL 一部失敗: ${msg}`); }
  return json.data;
}

const USER_QUERY = `
query($login: String!) {
  user(login: $login) {
    login name avatarUrl url bio company location websiteUrl twitterUsername createdAt
    followers { totalCount }
    following { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: {field: PUSHED_AT, direction: DESC}) {
      totalCount
      nodes { name isFork stargazerCount primaryLanguage { name color } }
    }
    pinnedItems(first: 6, types: REPOSITORY) {
      nodes { ... on Repository { name description url stargazerCount forkCount owner { login } primaryLanguage { name color } } }
    }
    organizations(first: 20) { nodes { login name avatarUrl url } }
    repositoriesContributedTo(first: 100, contributionTypes: [COMMIT, PULL_REQUEST, ISSUE, REPOSITORY], includeUserRepositories: false) {
      totalCount
      nodes { name description url stargazerCount forkCount isPrivate owner { login } primaryLanguage { name color } }
    }
    contributionsCollection {
      totalCommitContributions restrictedContributionsCount
      totalPullRequestContributions totalIssueContributions
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
      commitContributionsByRepository(maxRepositories: 100) {
        repository { primaryLanguage { name color } }
        contributions { totalCount }
      }
    }
  }
}`;

interface GqlRepo {
  name: string; description: string | null; url: string; stargazerCount: number; forkCount: number;
  owner: { login: string }; primaryLanguage: { name: string; color: string } | null;
}
const fromGql = (r: GqlRepo): Repo => ({
  name: r.name, owner: r.owner.login, description: r.description, url: r.url, stars: r.stargazerCount,
  forks: r.forkCount, language: r.primaryLanguage ? { name: r.primaryLanguage.name, color: color(r.primaryLanguage.name, r.primaryLanguage.color) } : null,
});

interface GqlUser {
  user: {
    login: string; name: string | null; avatarUrl: string; url: string; bio: string | null; company: string | null;
    location: string | null; websiteUrl: string | null; twitterUsername: string | null; createdAt: string;
    followers: { totalCount: number }; following: { totalCount: number };
    repositories: { totalCount: number; nodes: { name: string; isFork: boolean; stargazerCount: number; primaryLanguage: { name: string; color: string } | null }[] };
    pinnedItems: { nodes: GqlRepo[] };
    organizations: { nodes: { login: string; name: string | null; avatarUrl: string; url: string }[] };
    repositoriesContributedTo: { totalCount: number; nodes: (GqlRepo & { isPrivate: boolean })[] };
    contributionsCollection: {
      totalCommitContributions: number; restrictedContributionsCount: number;
      totalPullRequestContributions: number; totalIssueContributions: number;
      contributionCalendar: { totalContributions: number; weeks: { contributionDays: { date: string; contributionCount: number }[] }[] };
      commitContributionsByRepository: { repository: { primaryLanguage: { name: string; color: string } | null }; contributions: { totalCount: number } }[];
    };
  };
}

interface RestRepo {
  name: string; owner: { login: string }; description: string | null; html_url: string; fork: boolean;
  stargazers_count: number; forks_count: number; language: string | null; pushed_at: string;
}

const toRepo = (r: RestRepo): Repo => ({
  name: r.name, owner: r.owner.login, description: r.description, url: r.html_url,
  stars: r.stargazers_count, forks: r.forks_count,
  language: r.language ? { name: r.language, color: color(r.language) } : null,
});

/** 上位 5 言語 + その他 (カテゴリ色は 6 色まで) */
function topLangs(counts: Map<string, { color: string; value: number }>): Lang[] {
  const all = [...counts].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.value - a.value);
  const top = all.slice(0, 5);
  const rest = all.slice(5).reduce((s, l) => s + l.value, 0);
  if (rest > 0) top.push({ name: "Other", color: "#6b6b7b", value: rest });
  return top;
}

/** 直近のコミット (最大 300 件) を時間帯別に集計 */
async function commitHours(ctx: Ctx, login: string): Promise<{ hours: number[]; sample: number } | null> {
  const tz = ctx.timezone;
  const fmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: tz });
  const hours = Array(24).fill(0);
  let sample = 0;
  try {
    for (let page = 1; page <= 3; page++) {
      const r = await gh<{ items: { commit: { author: { date: string } } }[] }>(
        ctx, `/search/commits?q=author:${encodeURIComponent(login)}&sort=author-date&order=desc&per_page=100&page=${page}`,
      );
      for (const it of r.items) {
        hours[Number(fmt.format(new Date(it.commit.author.date)))]++;
        sample++;
      }
      if (r.items.length < 100) break;
    }
    return { hours, sample };
  } catch (e) {
    ctx.warn(`コミット時間帯の取得に失敗: ${(e as Error).message}`);
    return sample ? { hours, sample } : null;
  }
}

async function fetchOrg(ctx: Ctx, login: string): Promise<Portfolio["org"]> {
  let o: { login: string; name: string | null; description: string | null; avatar_url: string; html_url: string; blog: string | null; public_repos: number };
  try {
    o = await gh(ctx, `/orgs/${login}`);
  } catch (e) {
    ctx.warn(`組織 ${login} の取得に失敗: ${(e as Error).message}`);
    return null;
  }
  let top: Repo[] = [];
  try {
    top = (await gh<{ items: RestRepo[] }>(ctx, `/search/repositories?q=org:${login}&sort=stars&order=desc&per_page=6`)).items.map(toRepo);
  } catch (e) {
    ctx.warn(`組織リポジトリ検索に失敗 (${(e as Error).message}) → 最近更新順で代用`);
    try {
      const repos = await gh<RestRepo[]>(ctx, `/orgs/${login}/repos?sort=pushed&per_page=30`);
      top = repos.sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, 6).map(toRepo);
    } catch (e2) { ctx.warn(`組織リポジトリ一覧も失敗: ${(e2 as Error).message}`); }
  }
  return {
    login: o.login, name: o.name ?? o.login, description: o.description, avatar: o.avatar_url,
    url: o.html_url, blog: o.blog || null, publicRepos: o.public_repos, topRepos: top,
  };
}

async function fetchWithToken(ctx: Ctx, login: string): Promise<Main> {
  const { user: u } = await graphql<GqlUser>(ctx, USER_QUERY, { login });
  if (!u) throw new Error("GraphQL: user が取得できません");
  const cc = u.contributionsCollection;
  if (!cc) throw new Error("GraphQL: contributionsCollection が取得できません");
  u.repositories ??= { totalCount: 0, nodes: [] };
  u.pinnedItems ??= { nodes: [] };
  u.organizations ??= { nodes: [] };

  const byRepo = new Map<string, { color: string; value: number }>();
  for (const r of u.repositories.nodes) {
    if (r.isFork || !r.primaryLanguage) continue;
    const e = byRepo.get(r.primaryLanguage.name) ?? { color: color(r.primaryLanguage.name, r.primaryLanguage.color), value: 0 };
    e.value++;
    byRepo.set(r.primaryLanguage.name, e);
  }
  const byCommit = new Map<string, { color: string; value: number }>();
  for (const c of cc.commitContributionsByRepository) {
    const l = c.repository.primaryLanguage;
    if (!l) continue;
    const e = byCommit.get(l.name) ?? { color: color(l.name, l.color), value: 0 };
    e.value += c.contributions.totalCount;
    byCommit.set(l.name, e);
  }

  return {
    hasToken: true,
    profile: {
      login: u.login, name: u.name ?? u.login, avatar: u.avatarUrl, url: u.url, bio: u.bio, company: u.company,
      location: u.location, blog: u.websiteUrl, twitter: u.twitterUsername, createdAt: u.createdAt,
      followers: u.followers.totalCount, following: u.following.totalCount, publicRepos: u.repositories.totalCount,
    },
    orgs: u.organizations.nodes.map((o) => ({ login: o.login, name: o.name, avatar: o.avatarUrl, url: o.url })),
    stats: {
      stars: u.repositories.nodes.reduce((s, r) => s + r.stargazerCount, 0),
      commits: cc.totalCommitContributions + cc.restrictedContributionsCount,
      prs: cc.totalPullRequestContributions,
      issues: cc.totalIssueContributions,
      contributedTo: u.repositoriesContributedTo?.totalCount ?? null,
      contributions: cc.contributionCalendar.totalContributions,
    },
    calendar: cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount }))),
    langsByRepo: topLangs(byRepo),
    langsByCommit: topLangs(byCommit),
    pinned: u.pinnedItems.nodes.filter(Boolean).map(fromGql),
    contributedRepos: (u.repositoriesContributedTo?.nodes ?? [])
      .filter((r) => r && !r.isPrivate)
      .sort((a, b) => b.stargazerCount - a.stargazerCount)
      .map(fromGql),
  };
}

async function fetchPublic(ctx: Ctx, login: string): Promise<Main> {
  const [u, repos, orgs] = await Promise.all([
    gh<{ login: string; name: string | null; avatar_url: string; html_url: string; bio: string | null; company: string | null; location: string | null; blog: string | null; twitter_username: string | null; created_at: string; followers: number; following: number; public_repos: number }>(ctx, `/users/${login}`),
    gh<RestRepo[]>(ctx, `/users/${login}/repos?per_page=100&sort=pushed`),
    gh<{ login: string; avatar_url: string }[]>(ctx, `/users/${login}/orgs`),
  ]);
  const byRepo = new Map<string, { color: string; value: number }>();
  for (const r of repos) {
    if (r.fork || !r.language) continue;
    const e = byRepo.get(r.language) ?? { color: color(r.language), value: 0 };
    e.value++;
    byRepo.set(r.language, e);
  }
  const own = repos.filter((r) => !r.fork);
  return {
    hasToken: false,
    profile: {
      login: u.login, name: u.name ?? u.login, avatar: u.avatar_url, url: u.html_url, bio: u.bio, company: u.company,
      location: u.location, blog: u.blog || null, twitter: u.twitter_username, createdAt: u.created_at,
      followers: u.followers, following: u.following, publicRepos: u.public_repos,
    },
    orgs: orgs.map((o) => ({ login: o.login, name: null, avatar: o.avatar_url, url: `https://github.com/${o.login}` })),
    stats: { stars: repos.reduce((s, r) => s + r.stargazers_count, 0), commits: null, prs: null, issues: null, contributedTo: null, contributions: null },
    calendar: null,
    langsByRepo: topLangs(byRepo),
    langsByCommit: null,
    contributedRepos: null,
    pinned: [...own].sort((a, b) => b.stargazers_count - a.stargazers_count || b.pushed_at.localeCompare(a.pushed_at)).slice(0, 6).map(toRepo),
  };
}

type Main = Omit<Portfolio, "fetchedAt" | "warnings" | "org" | "commitHours" | "commitSample">;

export async function fetchPortfolio(opts: FetchOptions): Promise<Portfolio> {
  const warnings: string[] = [];
  const ctx: Ctx = { token: opts.token, timezone: opts.timezone, warn: (m) => { warnings.push(m); console.warn("[github]", m); } };
  if (!opts.token) ctx.warn("GITHUB_TOKEN 未設定 → 公開情報のみ表示");
  const [main, hours, org] = await Promise.all([
    opts.token
      ? fetchWithToken(ctx, opts.login).catch((e) => { ctx.warn(`${(e as Error).message} → REST にフォールバック`); return fetchPublic(ctx, opts.login); })
      : fetchPublic(ctx, opts.login),
    commitHours(ctx, opts.login),
    opts.org ? fetchOrg(ctx, opts.org) : Promise.resolve(null),
  ]);
  if (opts.org && !org) ctx.warn("組織情報なし → 宣伝セクションは非表示");
  return { ...main, fetchedAt: new Date().toISOString(), warnings, commitHours: hours?.hours ?? null, commitSample: hours?.sample ?? 0, org };
}

/** 失敗を含む取得結果は短めにキャッシュする (トークン未設定の警告だけなら通常どおり) */
export const isPartial = (p: Portfolio) => !!p.warnings?.some((w) => !w.startsWith("GITHUB_TOKEN 未設定"));
