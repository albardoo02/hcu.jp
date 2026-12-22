import { useEffect, useRef, useState } from "react";
import type { Craft } from "./scene";

/**
 * 画面右端のマイクラ演出。広い画面 (コンテンツの横に余白がある) でだけ表示し、
 * 動きを減らす設定 (prefers-reduced-motion) のときは出さない。three.js などは必要になってから読み込む。
 */
const WIDE = "(min-width: 1400px)";
const WIDTH = 180;
const BLOCK_PX = 40;

export function ScrollCraft() {
  const [enabled, setEnabled] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wide = matchMedia(WIDE);
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setEnabled(wide.matches && !calm.matches);
    on();
    wide.addEventListener("change", on);
    calm.addEventListener("change", on);
    return () => { wide.removeEventListener("change", on); calm.removeEventListener("change", on); };
  }, []);

  useEffect(() => {
    if (!enabled || !canvas.current) return;
    let craft: Craft | null = null;
    let disposed = false;
    const el = canvas.current;
    const progress = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      return max > 0 ? scrollY / max : 0;
    };
    const onScroll = () => craft?.setProgress(progress());
    const onResize = () => craft?.setSize(WIDTH, innerHeight);
    const ro = new ResizeObserver(onScroll); // ページ遷移で高さが変わったとき

    (async () => {
      // スキンが取れないとき (未設定・取得失敗) は何も出さない
      const res = await fetch("/api/skin").catch(() => null);
      if (!res?.ok || disposed) return;
      const skin = URL.createObjectURL(await res.blob());
      const capeRes = await fetch("/api/skin?part=cape").catch(() => null);
      const cape = capeRes?.ok ? URL.createObjectURL(await capeRes.blob()) : undefined;
      const { createCraft } = await import("./scene");
      if (disposed) return;
      craft = await createCraft({ canvas: el, width: WIDTH, height: innerHeight, blockPx: BLOCK_PX, skin, cape });
      craft.setProgress(progress());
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
      craft?.dispose();
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <canvas ref={canvas} aria-hidden
      className="pointer-events-none fixed bottom-0 right-0 z-10 opacity-0 transition-opacity duration-700 data-[ready]:opacity-100"
      style={{ width: WIDTH, height: "100dvh" }} />
  );
}
