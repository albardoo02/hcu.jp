import { useEffect, useState } from "react";
import type { Portfolio } from "../../shared/github-core";
import type { Promo, SkillGroup, Work } from "../../shared/portfolio-content";

export type { Lang, Repo } from "../../shared/github-core";
export type { Work, SkillGroup } from "../../shared/portfolio-content";

/** /api/public/portfolio (functions/) のレスポンス */
export type Data = Portfolio & {
  about: string | null;
  promo: Promo | null;
  timezone: string;
  works: Work[];
  skills: SkillGroup[];
};

// ページを移動しても再取得しないよう、1 回だけ取得して共有する
let pending: Promise<Data> | null = null;
const load = () =>
  (pending ??= fetch("/api/public/portfolio").then(async (r) => {
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
    return j as Data;
  }).catch((e) => { pending = null; throw e; }));

export function usePortfolio() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    load().then((d) => alive && setData(d)).catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, []);
  return { data, error };
}
