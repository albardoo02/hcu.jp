/**
 * Cloudflare Pages Function: GET /api/public/portfolio
 * GitHub から取得した結果を Cache API に 1 時間 (失敗を含むときは 5 分) 保存する。
 * 環境変数 (Pages の Settings → Variables and Secrets): GITHUB_TOKEN (任意、Secret で登録)
 */
import { fetchPortfolio, isPartial } from "../../../shared/github-core.ts";
import { contentForApi } from "../../../shared/portfolio-content.ts";
import { portfolio } from "../../../pages/site.config.ts";

interface Env { GITHUB_TOKEN?: string }
interface Ctx { request: Request; env: Env; waitUntil(p: Promise<unknown>): void }
declare const caches: { default: Cache };

const TTL = 60 * 60;
const PARTIAL_TTL = 5 * 60;
/** GitHub から取れないときに返す「最後に成功した結果」の保存期間 */
const LAST_GOOD_TTL = 30 * 24 * 60 * 60;

export async function onRequestGet({ request, env, waitUntil }: Ctx): Promise<Response> {
  // 設定を変えたらキャッシュも変わるよう、キーにバージョンを含める
  const v = hash(JSON.stringify(portfolio));
  const key = new Request(new URL(`/__cache/portfolio?v=${v}`, request.url));
  const lastGood = new Request(new URL(`/__cache/portfolio-last-good?v=${v}`, request.url));
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit;

  try {
    const data = await fetchPortfolio({
      login: portfolio.github,
      org: portfolio.org,
      timezone: portfolio.timezone,
      token: env.GITHUB_TOKEN,
    });
    const partial = isPartial(data);
    const body = JSON.stringify({ ...data, ...contentForApi(portfolio) });
    const res = json(body, partial ? PARTIAL_TTL : TTL);
    waitUntil(cache.put(key, res.clone()));
    if (!partial) waitUntil(cache.put(lastGood, json(body, LAST_GOOD_TTL)));
    return res;
  } catch (e) {
    console.error("[portfolio]", e);
    // 取得に失敗しても、前回成功した結果があればそれを返す
    const stale = await cache.match(lastGood);
    if (stale) return json(await stale.text(), PARTIAL_TTL);
    return Response.json({ error: "GitHub からの取得に失敗しました" }, { status: 502, headers: { "cache-control": "no-store" } });
  }
}

/** ブラウザは 5 分、エッジ (Cache API) は ttl 秒 */
const json = (body: string, ttl: number) => new Response(body, {
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": `public, max-age=300, s-maxage=${ttl}` },
});

function hash(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
