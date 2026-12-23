/**
 * Cloudflare Pages Function: GET /api/public/portfolio
 *
 * 閲覧者を GitHub の応答待ち (数秒〜数十秒) にさせないため、手元にある一番新しいデータをすぐ返し、
 * 古ければ裏 (waitUntil) で GitHub から取り直す (stale-while-revalidate)。
 *   1. 新しいキャッシュ (1 時間以内)          → そのまま返す
 *   2. 古いキャッシュ (最後に成功した結果)     → 返してから裏で更新
 *   3. ビルド時のデータ (dist/portfolio.json)  → 返してから裏で更新 (キャッシュが無いデータセンター向け)
 *   4. どれも無い                              → GitHub から取得するまで待つ
 * 環境変数: GITHUB_TOKEN (任意、Secret で登録)
 */
import { fetchPortfolio, isPartial } from "../../../shared/github-core.ts";
import { contentForApi } from "../../../shared/portfolio-content.ts";
import { portfolio } from "../../../pages/site.config.ts";

interface Env { GITHUB_TOKEN?: string; ASSETS: { fetch(req: Request | string): Promise<Response> } }
interface Ctx { request: Request; env: Env; waitUntil(p: Promise<unknown>): void }
declare const caches: { default: Cache };

const FRESH = 60 * 60;
/** 一部失敗した結果は早めに取り直す */
const PARTIAL_FRESH = 5 * 60;
/** 最後に成功した結果の保存期間 */
const KEEP = 30 * 24 * 60 * 60;
/** 裏の更新が重ならないようにするロックの長さ */
const LOCK = 60;

export async function onRequestGet({ request, env, waitUntil }: Ctx): Promise<Response> {
  const cache = caches.default;
  // 設定を変えたらキャッシュも変わるよう、キーにバージョンを含める
  const v = hash(JSON.stringify(portfolio));
  const k = (name: string) => new Request(new URL(`/__cache/portfolio-${name}?v=${v}`, request.url));
  const freshKey = k("fresh"), lastKey = k("last"), lockKey = k("lock");

  const fresh = await cache.match(freshKey);
  if (fresh) return respond(await fresh.text(), "fresh");

  async function refresh(): Promise<string> {
    const data = await fetchPortfolio({ login: portfolio.github, org: portfolio.org, timezone: portfolio.timezone, token: env.GITHUB_TOKEN });
    const body = JSON.stringify({ ...data, ...contentForApi(portfolio) });
    const partial = isPartial(data);
    await Promise.all([
      cache.put(freshKey, stored(body, partial ? PARTIAL_FRESH : FRESH)),
      partial ? null : cache.put(lastKey, stored(body, KEEP)),
    ]);
    return body;
  }

  async function background() {
    if (await cache.match(lockKey)) return; // 別のリクエストが更新中
    await cache.put(lockKey, stored("1", LOCK));
    await refresh().catch((e) => console.error("[portfolio] refresh", e));
    await cache.delete(lockKey);
  }

  const stale = (await cache.match(lastKey))?.text() ?? snapshot(env, request);
  const body = await stale;
  if (body) {
    waitUntil(background());
    return respond(body, "stale");
  }

  try {
    return respond(await refresh(), "miss");
  } catch (e) {
    console.error("[portfolio]", e);
    return Response.json({ error: "GitHub からの取得に失敗しました" }, { status: 502, headers: { "cache-control": "no-store" } });
  }
}

/** ビルド時に作ったデータ (vite.config.ts の snapshot) */
async function snapshot(env: Env, request: Request): Promise<string | null> {
  try {
    const r = await env.ASSETS.fetch(new URL("/portfolio.json", request.url).toString());
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) return null;
    const d = (await r.json()) as { profile?: unknown };
    // 表示内容 (自己紹介など) は今の設定で上書き
    return d.profile ? JSON.stringify({ ...d, ...contentForApi(portfolio) }) : null;
  } catch {
    return null;
  }
}

const respond = (body: string, state: string) => new Response(body, {
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300", "x-portfolio-cache": state },
});
const stored = (body: string, ttl: number) => new Response(body, { headers: { "cache-control": `public, max-age=${ttl}` } });

function hash(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
