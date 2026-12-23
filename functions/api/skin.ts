/**
 * Cloudflare Pages Function: GET /api/skin?part=skin|cape
 * pages/site.config.ts の minecraft.uuid のスキン (またはマント) の PNG を同一オリジンで返す (WebGL で使うため)。
 * Mojang の API は Cloudflare からのアクセスを拒否することがあるので、失敗したら外部のミラーを順に試す。
 * 結果は 1 日キャッシュする。
 */
import { minecraft } from "../../pages/site.config.ts";

interface Ctx { request: Request; waitUntil(p: Promise<unknown>): void }
declare const caches: { default: Cache };
type Part = "skin" | "cape";

const DAY = 24 * 60 * 60;
const UA = { "user-agent": "hcu.jp-portfolio" };

/** Mojang 公式: sessionserver → textures.minecraft.net */
async function fromMojang(uuid: string, part: Part): Promise<string | null> {
  const r = await fetch(`https://sessionserver.mojang.com/session/minecraft/profile/${uuid}`, { headers: UA });
  if (!r.ok) throw new Error(`sessionserver ${r.status}`);
  const { properties } = (await r.json()) as { properties: { name: string; value: string }[] };
  const t = JSON.parse(atob(properties.find((p) => p.name === "textures")!.value)) as {
    textures: { SKIN?: { url: string }; CAPE?: { url: string } };
  };
  const url = (part === "cape" ? t.textures.CAPE : t.textures.SKIN)?.url;
  return url ? url.replace(/^http:/, "https:") : null;
}

const MIRRORS: Record<Part, ((uuid: string) => string)[]> = {
  skin: [(u) => `https://mc-heads.net/skin/${u}`, (u) => `https://crafatar.com/skins/${u}`],
  cape: [(u) => `https://crafatar.com/capes/${u}`],
};

async function png(url: string): Promise<Response | null> {
  const r = await fetch(url, { headers: UA });
  return r.ok && (r.headers.get("content-type") ?? "").includes("image/png") ? r : null;
}

export async function onRequestGet({ request, waitUntil }: Ctx): Promise<Response> {
  const part: Part = new URL(request.url).searchParams.get("part") === "cape" ? "cape" : "skin";
  if (!minecraft) return notFound("not configured");
  const uuid = minecraft.uuid.replace(/-/g, "").toLowerCase();

  const key = new Request(new URL(`/__cache/skin/${uuid}/${part}`, request.url));
  const hit = await caches.default.match(key);
  if (hit) return hit;

  const tried: string[] = [];
  let img: Response | null = null;
  let source = "";
  try {
    const url = await fromMojang(uuid, part);
    if (url === null) return notFound(`no ${part}`); // マントを持っていない
    img = await png(url);
    source = "mojang";
    if (!img) tried.push(`textures ${url}`);
  } catch (e) { tried.push((e as Error).message); }
  for (const m of MIRRORS[part]) {
    if (img) break;
    const url = m(uuid);
    try { img = await png(url); source = new URL(url).host; } catch {}
    if (!img) tried.push(url);
  }
  if (!img) {
    console.error("[skin]", tried);
    const res = new Response(`unavailable: ${tried.join(", ")}`, { status: 404, headers: { "cache-control": "public, max-age=3600" } });
    waitUntil(caches.default.put(key, res.clone())); // 取れなかったことも 1 時間覚えておく (毎回ミラーを回らない)
    return res;
  }

  const res = new Response(img.body, {
    headers: { "content-type": "image/png", "cache-control": `public, max-age=${DAY}, s-maxage=${DAY}`, "x-skin-source": source },
  });
  waitUntil(caches.default.put(key, res.clone()));
  return res;
}

const notFound = (why: string) => new Response(why, { status: 404, headers: { "cache-control": "public, max-age=3600" } });
