import {
  BoxGeometry, Color, Group, Mesh, MeshBasicMaterial, type Material, Vector3,
} from "three";
import { PlayerAnimation, SkinViewer, type PlayerObject } from "skinview3d";
import { PARTICLE, makeBlockTextures, makeCrackTextures, type BlockKind, type BlockFaces } from "./textures";

/**
 * スクロール連動のマイクラ演出。
 * 画面右端にブロックの柱を立て、その上にスキンを貼ったプレイヤーを乗せる。
 * 下にスクロール → 足元のブロックを掘る (ヒビ → 破壊 → 落下)、上にスクロール → ブロックを置いて積み上がる。
 *
 * 単位は Minecraft と同じ「1 ブロック = 16」。プレイヤーの足は y = 柱の高さ * 16。
 */

export interface CraftOptions {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  /** 1 ブロックの画面上の大きさ (px) */
  blockPx: number;
  skin: string;
  cape?: string;
}

export interface Craft {
  /** 0 = ページ最上部、1 = 最下部 */
  setProgress(p: number): void;
  setSize(width: number, height: number, blockPx: number): void;
  dispose(): void;
}

const U = 16;
const YAW = (34 * Math.PI) / 180;
const PITCH = (16 * Math.PI) / 180;
const FOV = 18;

/** 上から順の地層 (足りない分は石 + 鉱石を繰り返す) */
function layers(n: number): BlockKind[] {
  const ores: BlockKind[] = ["coal", "iron", "coal", "redstone", "gold", "iron", "diamond"];
  const out: BlockKind[] = ["grass", "dirt", "dirt", "dirt"];
  for (let k = 0; out.length < n; k++) out.push(k % 3 === 2 ? ores[Math.floor(k / 3) % ores.length] : "stone");
  return out.slice(0, n);
}

/** Minecraft 風の面ごとの明るさ (+x, -x, +y, -y, +z, -z) */
const SHADE = [0.72, 0.72, 1, 0.5, 0.86, 0.86];

/** ピクセルの並びから立体のアイテムを作る ("H" と "S" の色) */
function voxelSprite(rows: string[], colors: Record<string, string>): Group {
  const g = new Group();
  const geo = new BoxGeometry(1, 1, 1);
  const mats: Record<string, Material> = {};
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (!colors[ch]) return;
    mats[ch] ??= new MeshBasicMaterial({ color: colors[ch] });
    const m = new Mesh(geo, mats[ch]);
    m.position.set(0, rows.length - 1 - y, x); // 横 → 前 (z)、縦 → 上 (y)
    g.add(m);
  }));
  return g;
}

export async function createCraft(opts: CraftOptions): Promise<Craft> {
  // skinview3d は不透明な WebGL を作るので、透過ありのコンテキストを先に作っておく (three が同じものを使う)
  opts.canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false })
    ?? opts.canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });

  const viewer = new SkinViewer({
    canvas: opts.canvas, width: opts.width, height: opts.height,
    skin: opts.skin, model: "auto-detect", enableControls: false, pixelRatio: "match-device",
  });
  if (opts.cape) viewer.loadCape(opts.cape).catch(() => {});
  viewer.composer.removePass(viewer.fxaaPass); // ピクセルをくっきり
  viewer.background = null;
  viewer.globalLight.intensity = 3;
  viewer.cameraLight.intensity = 0.6;
  viewer.controls.maxDistance = Infinity;
  viewer.controls.minDistance = 0;

  const tex = makeBlockTextures();
  const cracks = makeCrackTextures();
  const blockGeo = new BoxGeometry(U, U, U);
  const matCache = new Map<BlockFaces, Material[]>();
  const materials = (f: BlockFaces) => {
    let m = matCache.get(f);
    if (!m) {
      const faces = [f.side, f.side, f.top, f.bottom, f.side, f.side];
      m = faces.map((t, i) => new MeshBasicMaterial({ map: t, color: new Color(SHADE[i], SHADE[i], SHADE[i]) }));
      matCache.set(f, m);
    }
    return m;
  };

  const world = new Group();
  viewer.scene.add(world);

  // ---- 柱 ----
  let kinds: BlockKind[] = []; // index 0 = 一番下の岩盤、1..n = 掘れるブロック (下から)
  let blocks: Mesh[] = [];
  let n = 0;
  let cur = 0, target = 0, count = 0;
  const pops = new Map<Mesh, number>();

  function build(height: number) {
    for (const b of blocks) world.remove(b);
    const visible = (height / opts.blockPx) - 4.8; // プレイヤー (2 ブロック)・ヘッダー・余白の分を引く
    n = Math.max(3, Math.min(40, Math.floor(visible)));
    kinds = ["bedrock", ...layers(n).reverse()];
    blocks = kinds.map((k, i) => {
      const m = new Mesh(blockGeo, materials(tex[k]));
      m.position.set(0, i * U + U / 2, 0);
      world.add(m);
      return m;
    });
    cur = target = count = Math.round(n * (1 - progress));
    feetY = (count + 1) * U;
    sync();
  }

  function sync() {
    blocks.forEach((b, i) => { b.visible = i === 0 || i <= count; });
  }

  // ---- ヒビ ----
  const crackMats = cracks.map((t) => new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  const crack = new Mesh(new BoxGeometry(U + 0.05, U + 0.05, U + 0.05), crackMats[0]);
  crack.visible = false;
  world.add(crack);

  // ---- 破片 ----
  const partGeo = new BoxGeometry(2.4, 2.4, 2.4);
  const partMats = new Map<string, MeshBasicMaterial>();
  const parts: { m: Mesh; v: Vector3; life: number }[] = [];
  function burst(i: number) {
    const pal = PARTICLE[kinds[i]];
    for (let k = 0; k < 16; k++) {
      const c = pal[Math.floor(Math.random() * pal.length)];
      if (!partMats.has(c)) partMats.set(c, new MeshBasicMaterial({ color: c }));
      const m = new Mesh(partGeo, partMats.get(c)!);
      m.position.set((Math.random() - 0.5) * U, i * U + U * (0.3 + Math.random() * 0.6), (Math.random() - 0.5) * U);
      world.add(m);
      parts.push({ m, v: new Vector3((Math.random() - 0.5) * 90, 40 + Math.random() * 70, (Math.random() - 0.5) * 90), life: 0.55 + Math.random() * 0.3 });
    }
  }

  // ---- 手に持つもの ----
  const pickaxe = voxelSprite([
    "...HHHH..",
    "......HH.",
    ".....SHH.",
    "....S..H.",
    "...S...H.",
    "..S......",
    ".S.......",
    "S........",
  ], { H: "#4fd8e0", S: "#7a5530" });
  pickaxe.scale.setScalar(1.15);
  pickaxe.position.set(0, -11, -1.5);
  pickaxe.rotation.x = 0.35;
  const heldBlock = new Mesh(new BoxGeometry(5.5, 5.5, 5.5), materials(tex.grass));
  heldBlock.position.set(0, -11, 2.5);
  heldBlock.visible = false;

  // ---- カメラ ----
  function placeCamera(w: number, h: number) {
    const cam = viewer.camera;
    cam.fov = FOV;
    cam.aspect = w / h;
    cam.near = 10;
    cam.far = 100000;
    const visH = (h / opts.blockPx) * U;
    const dist = visH / 2 / Math.tan((FOV / 2) * (Math.PI / 180));
    const target = new Vector3(0, visH / 2 - U * 0.55, 0);
    cam.position.set(
      target.x + dist * Math.sin(YAW) * Math.cos(PITCH),
      target.y + dist * Math.sin(PITCH),
      target.z + dist * Math.cos(YAW) * Math.cos(PITCH),
    );
    viewer.controls.target.copy(target);
    cam.updateProjectionMatrix();
  }

  // ---- プレイヤー ----
  let progress = 0;
  let feetY = 0, vy = 0, hop = 0;
  let dir = 0;            // 1 = 掘る (下スクロール)、-1 = 積む (上スクロール)
  let lastInput = -10, swing = 0, clock = 0;
  let mounted = false;

  class CraftAnimation extends PlayerAnimation {
    protected animate(player: PlayerObject, dt: number) {
      dt = Math.min(dt, 0.05);
      clock += dt;
      if (!mounted) {
        player.skin.rightArm.add(pickaxe, heldBlock);
        mounted = true;
      }

      // 目標の高さへ。速すぎるスクロールでも 1 個ずつ壊れるよう速度に上限を付ける
      const diff = target - cur;
      cur += Math.sign(diff) * Math.min(Math.abs(diff), Math.max(2.5, Math.abs(diff) * 6) * dt);
      const c = Math.max(0, Math.min(n, Math.ceil(cur - 1e-3)));
      while (c < count) { burst(count); count--; }
      while (c > count) { count++; pops.set(blocks[count], 0); hop = 1; }
      sync();

      // ヒビ (掘っている途中だけ)
      const frac = count - cur;
      if (dir > 0 && count > 0 && frac > 0.02) {
        crack.visible = true;
        crack.material = crackMats[Math.min(9, Math.floor(frac * 10))];
        crack.position.copy(blocks[count].position);
      } else crack.visible = false;

      // 置いたブロックのポップ
      for (const [m, t] of pops) {
        const nt = t + dt / 0.14;
        const s = nt >= 1 ? 1 : 0.55 + 0.45 * Math.sin((nt * Math.PI) / 2);
        m.scale.setScalar(s);
        if (nt >= 1) pops.delete(m); else pops.set(m, nt);
      }

      // 落下 / ジャンプ
      const surface = (count + 1) * U;
      if (feetY > surface + 0.01) { vy -= 640 * dt; feetY = Math.max(surface, feetY + vy * dt); if (feetY === surface) vy = 0; }
      else { feetY = surface; vy = 0; }
      hop = Math.max(0, hop - dt / 0.22);
      // モデルの足は原点から -16 の位置
      viewer.playerWrapper.position.set(0, feetY + 16 + Math.sin(hop * Math.PI) * 7, 0);
      viewer.playerWrapper.rotation.y = 0.32;

      // 腕・頭
      const active = clock - lastInput < 0.28 || Math.abs(target - cur) > 0.02;
      const s = player.skin;
      if (active) {
        swing += dt * 13;
        s.rightArm.rotation.x = -(0.35 + 0.95 * Math.abs(Math.sin(swing)));
        s.head.rotation.x += ((dir > 0 ? 0.65 : 0.5) - s.head.rotation.x) * Math.min(1, dt * 12);
      } else {
        s.rightArm.rotation.x += (-0.18 + Math.sin(clock * 1.6) * 0.04 - s.rightArm.rotation.x) * Math.min(1, dt * 8);
        s.head.rotation.x += (0.12 - s.head.rotation.x) * Math.min(1, dt * 6);
      }
      s.leftArm.rotation.x = Math.sin(clock * 1.6 + 1) * 0.04;
      s.rightArm.rotation.z = 0.04;
      s.leftArm.rotation.z = -0.04;
      pickaxe.visible = dir >= 0;
      heldBlock.visible = dir < 0;
      // マントを少し揺らす
      player.cape.rotation.x = 0.12 + Math.abs(vy) * 0.002 + (active ? 0.05 : 0) + Math.sin(clock * 2) * 0.02;

      // 破片
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life -= dt;
        p.v.y -= 380 * dt;
        p.m.position.addScaledVector(p.v, dt);
        const floor = (count + 1) * U + 1.2;
        if (p.m.position.y < floor && Math.abs(p.m.position.x) < U / 2 && Math.abs(p.m.position.z) < U / 2) { p.m.position.y = floor; p.v.set(p.v.x * 0.5, 0, p.v.z * 0.5); }
        p.m.scale.setScalar(Math.max(0.2, Math.min(1, p.life * 2.5)));
        if (p.life <= 0) { world.remove(p.m); parts.splice(i, 1); }
      }
    }
  }
  viewer.animation = new CraftAnimation();

  placeCamera(opts.width, opts.height);
  build(opts.height);

  return {
    setProgress(p) {
      p = Math.max(0, Math.min(1, p));
      if (p !== progress) {
        dir = p > progress ? 1 : -1;
        lastInput = clock;
      }
      progress = p;
      target = n * (1 - p);
    },
    setSize(w, h, blockPx) {
      opts.blockPx = blockPx;
      viewer.setSize(w, h);
      placeCamera(w, h);
      build(h);
    },
    dispose() {
      viewer.dispose();
    },
  };
}
