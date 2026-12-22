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

export async function onRequestGet({ request, env, waitUntil }: Ctx): Promise<Response> {
  // 設定を変えたらキャッシュも変わるよう、キーにバージョンを含める
  const key = new Request(new URL(`/__cache/portfolio?v=${hash(JSON.stringify(portfolio))}`, request.url));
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
    const ttl = isPartial(data) ? PARTIAL_TTL : TTL;
    const res = new Response(JSON.stringify({ ...data, ...contentForApi(portfolio) }), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        // ブラウザは 5 分、エッジ (Cache API) は ttl 秒
        "cache-control": `public, max-age=300, s-maxage=${ttl}`,
      },
    });
    waitUntil(cache.put(key, res.clone()));
    return res;
  } catch (e) {
    console.error("[portfolio]", e);
    return Response.json({ error: "GitHub からの取得に失敗しました" }, { status: 502, headers: { "cache-control": "no-store" } });
  }
}

function hash(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
