import { CanvasTexture, NearestFilter, SRGBColorSpace } from "three";

/**
 * ブロックのテクスチャ (16x16) をコードで描く。公式テクスチャは使わず、色パレットと乱数で生成した自作ピクセルアート。
 */

export type BlockKind = "grass" | "dirt" | "stone" | "coal" | "iron" | "gold" | "redstone" | "diamond" | "bedrock";

const S = 16;

/** 決まった結果になる乱数 (ブロックごとに見た目を固定) */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Ctx = CanvasRenderingContext2D;
const pick = (r: () => number, pal: string[]) => pal[Math.floor(r() * pal.length)];

function noise(ctx: Ctx, r: () => number, pal: string[]) {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { ctx.fillStyle = pick(r, pal); ctx.fillRect(x, y, 1, 1); }
}

const PAL = {
  dirt: ["#8b6343", "#7a5639", "#94694a", "#6b4a32", "#a2774f", "#866043"],
  grass: ["#5d9b3a", "#4f8a30", "#6aab41", "#7bbd4c", "#45792a", "#5a9637"],
  stone: ["#828282", "#777777", "#8c8c8c", "#6e6e6e", "#9a9a9a", "#7d7d7d"],
  bedrock: ["#575757", "#3b3b3b", "#7b7b7b", "#2a2a2a", "#1d1d1d", "#4a4a4a"],
};

const ORE: Record<string, string[]> = {
  coal: ["#2a2a2a", "#3c3c3c", "#1b1b1b"],
  iron: ["#d9b296", "#c69c7e", "#e9cab2"],
  gold: ["#fde74c", "#e3c12a", "#fff38a"],
  redstone: ["#e01b1b", "#a50d0d", "#ff4d4d"],
  diamond: ["#5ce9f2", "#2fc3cf", "#a6fbff"],
};

/** 粒子に使う代表色 */
export const PARTICLE: Record<BlockKind, string[]> = {
  grass: [...PAL.dirt.slice(0, 3), ...PAL.grass.slice(0, 3)],
  dirt: PAL.dirt,
  stone: PAL.stone,
  coal: [...PAL.stone.slice(0, 3), ...ORE.coal],
  iron: [...PAL.stone.slice(0, 3), ...ORE.iron],
  gold: [...PAL.stone.slice(0, 3), ...ORE.gold],
  redstone: [...PAL.stone.slice(0, 3), ...ORE.redstone],
  diamond: [...PAL.stone.slice(0, 3), ...ORE.diamond],
  bedrock: PAL.bedrock,
};

function texture(draw: (ctx: Ctx) => void): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  draw(ctx);
  const t = new CanvasTexture(c);
  t.magFilter = NearestFilter;
  t.minFilter = NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = SRGBColorSpace;
  return t;
}

function ore(ctx: Ctx, r: () => number, pal: string[]) {
  noise(ctx, r, PAL.stone);
  // 2〜4 ピクセルの塊をいくつか置く
  for (let n = 0; n < 5; n++) {
    let x = 2 + Math.floor(r() * 12), y = 2 + Math.floor(r() * 12);
    for (let k = 0; k < 3 + Math.floor(r() * 3); k++) {
      ctx.fillStyle = pick(r, pal);
      ctx.fillRect(x, y, 1, 1);
      x = Math.max(1, Math.min(14, x + Math.round(r() * 2 - 1)));
      y = Math.max(1, Math.min(14, y + Math.round(r() * 2 - 1)));
    }
  }
}

export interface BlockFaces { top: CanvasTexture; side: CanvasTexture; bottom: CanvasTexture }

export function makeBlockTextures(): Record<BlockKind, BlockFaces> {
  const same = (t: CanvasTexture): BlockFaces => ({ top: t, side: t, bottom: t });
  const dirt = texture((c) => noise(c, rng(11), PAL.dirt));
  const grassTop = texture((c) => noise(c, rng(12), PAL.grass));
  const grassSide = texture((c) => {
    const r = rng(13);
    noise(c, r, PAL.dirt);
    for (let x = 0; x < S; x++) {
      const h = 3 + (r() < 0.45 ? 1 : 0) + (r() < 0.15 ? 1 : 0);
      for (let y = 0; y < h; y++) { c.fillStyle = pick(r, PAL.grass); c.fillRect(x, y, 1, 1); }
    }
  });
  const out = {
    grass: { top: grassTop, side: grassSide, bottom: dirt },
    dirt: same(dirt),
    stone: same(texture((c) => noise(c, rng(21), PAL.stone))),
    bedrock: same(texture((c) => noise(c, rng(31), PAL.bedrock))),
  } as Record<BlockKind, BlockFaces>;
  let seed = 40;
  for (const k of Object.keys(ORE) as BlockKind[]) out[k] = same(texture((c) => ore(c, rng(seed++), ORE[k])));
  return out;
}

/** 破壊中のヒビ (10 段階)。中心から伸びるランダムウォークを段階ごとに長くする */
export function makeCrackTextures(): CanvasTexture[] {
  const r = rng(99);
  const order: [number, number][] = [];
  const seen = new Set<string>();
  const walkers = Array.from({ length: 5 }, () => [6 + Math.floor(r() * 4), 6 + Math.floor(r() * 4)]);
  while (order.length < 110) {
    for (const w of walkers) {
      const key = `${w[0]},${w[1]}`;
      if (!seen.has(key)) { seen.add(key); order.push([w[0], w[1]]); }
      w[0] = Math.max(0, Math.min(15, w[0] + Math.round(r() * 2 - 1)));
      w[1] = Math.max(0, Math.min(15, w[1] + Math.round(r() * 2 - 1)));
    }
  }
  return Array.from({ length: 10 }, (_, stage) =>
    texture((c) => {
      const n = Math.round(((stage + 1) / 10) * order.length);
      for (let i = 0; i < n; i++) {
        c.fillStyle = i % 4 === 0 ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.62)";
        c.fillRect(order[i][0], order[i][1], 1, 1);
      }
    }),
  );
}
