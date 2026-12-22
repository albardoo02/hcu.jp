/**
 * Cloudflare Pages Function: GET /api/skin?part=skin|cape
 * pages/site.config.ts の minecraft.name のスキン (またはマント) の PNG を同一オリジンで返す。
 * Mojang API → textures.minecraft.net を 1 日キャッシュする (WebGL で使うため同一オリジンにしている)。
 */
import { minecraft } from "../../pages/site.config.ts";

interface Ctx { request: Request; waitUntil(p: Promise<unknown>): void }
declare const caches: { default: Cache };

const DAY = 24 * 60 * 60;

export async function onRequestGet({ request, waitUntil }: Ctx): Promise<Response> {
  const part = new URL(request.url).searchParams.get("part") === "cape" ? "cape" : "skin";
  if (!minecraft) return new Response("not configured", { status: 404 });

  const key = new Request(new URL(`/__cache/skin/${encodeURIComponent(minecraft.name.toLowerCase())}/${part}`, request.url));
  const hit = await caches.default.match(key);
  if (hit) return hit;

  try {
    const profile = await fetch(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(minecraft.name)}`);
    if (!profile.ok) return notFound(`profile ${profile.status}`);
    const { id } = (await profile.json()) as { id: string };

    const session = await fetch(`https://sessionserver.mojang.com/session/minecraft/profile/${id}`);
    if (!session.ok) return notFound(`session ${session.status}`);
    const { properties } = (await session.json()) as { properties: { name: string; value: string }[] };
    const textures = JSON.parse(atob(properties.find((p) => p.name === "textures")!.value)) as {
      textures: { SKIN?: { url: string; metadata?: { model?: string } }; CAPE?: { url: string } };
    };
    const tex = part === "cape" ? textures.textures.CAPE : textures.textures.SKIN;
    if (!tex) return notFound(`no ${part}`);

    const img = await fetch(tex.url.replace(/^http:/, "https:"));
    if (!img.ok) return notFound(`texture ${img.status}`);
    const res = new Response(img.body, {
      headers: {
        "content-type": "image/png",
        "cache-control": `public, max-age=${DAY}, s-maxage=${DAY}`,
        "x-skin-model": part === "skin" ? (tex as { metadata?: { model?: string } }).metadata?.model ?? "default" : "",
      },
    });
    waitUntil(caches.default.put(key, res.clone()));
    return res;
  } catch (e) {
    console.error("[skin]", e);
    return new Response("upstream error", { status: 502, headers: { "cache-control": "no-store" } });
  }
}

const notFound = (why: string) => new Response(why, { status: 404, headers: { "cache-control": "public, max-age=3600" } });
