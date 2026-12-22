/** ポートフォリオに表示する手書きの情報 (GitHub API から取れないもの) の型。値は pages/site.config.ts */

export interface Work {
  name: string;
  /** 1〜2 行の説明 */
  description: string;
  /** 使った技術など */
  tags?: string[];
  /** owner/repo 形式。GitHub へのリンクになる */
  repo?: string;
  /** 公開サイトなど */
  url?: string;
  /** カードの左上に出す一言 (例: "Chrome 拡張") */
  kind?: string;
}

export interface SkillGroup {
  label: string;
  items: string[];
}

export interface Promo {
  title?: string; body?: string; address?: string; website?: string; discord?: string;
}

export interface PortfolioContent {
  /** GitHub のユーザー名 */
  github: string;
  /** コミット時間帯グラフ・現在時刻のタイムゾーン */
  timezone: string;
  /** 自己紹介 (改行可) */
  about?: string;
  /** 宣伝する GitHub Organization */
  org?: string;
  /** 宣伝セクションの文言 */
  promo?: Promo;
  /** 主な制作物 */
  works?: Work[];
  /** スキル (カテゴリ別) */
  skills?: SkillGroup[];
}

/** API が返す、GitHub データに足す部分 */
export const contentForApi = (p: PortfolioContent) => ({
  about: p.about ?? null,
  promo: p.promo ?? null,
  timezone: p.timezone,
  works: p.works ?? [],
  skills: p.skills ?? [],
});
