import { useEffect, useState } from "react";

/**
 * ライト / ダーク切り替え。標準はライト、選んだものは localStorage に保存。
 * 初回描画前の適用は web/index.html のインラインスクリプトが行う (ちらつき防止)。
 */
export type Theme = "light" | "dark";
const KEY = "theme";
const COLORS: Record<Theme, string> = { light: "#f3f9fe", dark: "#06090f" };

const current = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light");

function apply(t: Theme) {
  document.documentElement.classList.toggle("dark", t === "dark");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", COLORS[t]);
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(current);
  useEffect(() => { apply(theme); }, [theme]);
  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    try { localStorage.setItem(KEY, next); } catch {}
    setTheme(next);
  };
  return { theme, toggle };
}
