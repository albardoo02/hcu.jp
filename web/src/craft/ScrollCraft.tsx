import { useEffect, useRef, useState } from "react";
import type { Craft } from "./scene";

/**
 * 画面右端のマイクラ演出。本文 (max-w-6xl) の右の余白に収まる大きさで表示し、
 * 余白が狭すぎる画面や、動きを減らす設定 (prefers-reduced-motion) のときは出さない。
 * three.js などは表示するときだけ読み込む。
 */
const CONTENT = 1152; // max-w-6xl
const PADDING = 20;   // px-5

interface Size { width: number; block: number }

/** 右の余白から、キャンバスの幅とブロックの大きさを決める (null = 表示しない) */
function measure(): Size | null {
  const free = Math.max(0, (innerWidth - CONTENT) / 2) + PADDING - 6;
  if (free < 58) return null;
  return { width: Math.min(180, Math.floor(free)), block: Math.max(22, Math.min(40, Math.round(free * 0.4))) };
}

const same = (a: Size | null, b: Size | null) => a?.width === b?.width && a?.block === b?.block;

export function ScrollCraft() {
  const [size, setSize] = useState<Size | null>(null);
  const [calm, setCalm] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const craft = useRef<Craft | null>(null);
  const enabled = !!size && !calm;

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const onMq = () => setCalm(mq.matches);
    const onResize = () => setSize((s) => { const n = measure(); return same(s, n) ? s : n; });
    onMq(); onResize();
    mq.addEventListener("change", onMq);
    addEventListener("resize", onResize);
    return () => { mq.removeEventListener("change", onMq); removeEventListener("resize", onResize); };
  }, []);

  useEffect(() => {
    if (!enabled || !canvas.current) return;
    let disposed = false;
    const el = canvas.current;
    const progress = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      return max > 0 ? scrollY / max : 0;
    };
    const onScroll = () => craft.current?.setProgress(progress());
    const onResize = () => { const s = measure(); if (s) craft.current?.setSize(s.width, innerHeight, s.block); }; // 幅・高さの変化
    const ro = new ResizeObserver(onScroll); // ページ遷移で高さが変わったとき

    (async () => {
      // ページの描画を優先し、ブラウザの手が空いてから読み込む
      await new Promise<void>((r) => ("requestIdleCallback" in window ? requestIdleCallback(() => r(), { timeout: 2500 }) : setTimeout(r, 1200)));
      if (disposed) return;
      const blob = (r: Response | null) => (r?.ok ? r.blob().then((b) => URL.createObjectURL(b)) : undefined);
      const [skin, cape, { createCraft }] = await Promise.all([
        fetch("/api/skin").catch(() => null).then(blob),
        fetch("/api/skin?part=cape").catch(() => null).then(blob),
        import("./scene"),
      ]);
      // スキンが取れないとき (未設定・取得失敗) は何も出さない
      if (!skin) { console.warn("[craft] skin を取得できませんでした"); return; }
      const s = measure();
      if (disposed || !s) return;
      craft.current = await createCraft({ canvas: el, width: s.width, height: innerHeight, blockPx: s.block, skin, cape });
      craft.current.setProgress(progress());
      el.dataset.ready = "1";
      addEventListener("scroll", onScroll, { passive: true });
      addEventListener("resize", onResize);
      ro.observe(document.body);
    })().catch((e) => console.warn("[craft]", e));

    return () => {
      disposed = true;
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onResize);
      ro.disconnect();
      craft.current?.dispose();
      craft.current = null;
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <canvas ref={canvas} aria-hidden
      className="pointer-events-none fixed bottom-0 right-0 z-10 opacity-0 transition-opacity duration-700 data-[ready]:opacity-100"
      style={{ width: size!.width, height: "100dvh" }} />
  );
}
