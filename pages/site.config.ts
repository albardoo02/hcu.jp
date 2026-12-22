import type { PortfolioContent } from "../shared/portfolio-content.ts";

/** サイトの設定。表示内容はここを編集するだけで変わります */

export const site = {
  /** 公開 URL (OGP・canonical に使う) */
  url: "https://hcu.jp",
  title: "albardoo02 — hcu.jp",
  description: "albardoo02 のポートフォリオ。Minecraft プラグイン (Paper / Kotlin・Java)、Web、ブラウザ拡張、Android アプリなどを作っています。",
};

/**
 * スクロール演出 (ブロックを掘る / 積むプレイヤー) に使う Minecraft アカウント。null で演出なし。
 * uuid は https://api.mojang.com/users/profiles/minecraft/<名前> の id
 * (Mojang の名前検索 API は Cloudflare から使えないため、UUID で指定する)
 */
export const minecraft: { name: string; uuid: string } | null = { name: "albardoo02", uuid: "760e047bcdd4472cbb69c0dcf42531f6" };

export const portfolio: PortfolioContent = {
  github: "albardoo02",
  timezone: "Asia/Tokyo",
  about: `
広島市立大学の学生です。
Minecraft サーバー「アジ鯖 (Azisaba Network)」でプラグイン開発・インフラまわりを担当しています。
大学生活を便利にするツール (いちぽる・カスパ向けの拡張やアプリ) も作っています。
`,
  works: [
    {
      name: "Klados",
      kind: "Web サービス",
      description: "Markdown を書くだけで Web サイトを構築・公開できるプラットフォーム。リアルタイム共同編集・テーマ・アナリティクス・コメント機能つき。",
      tags: ["Next.js", "TypeScript", "Go", "PostgreSQL", "Redis"],
      repo: "albardoo02/Klados",
      url: "https://klados.app",
    },
    {
      name: "カスパ拡張",
      kind: "Chrome 拡張",
      description: "UNIVERSAL PASSPORT RX (カスパ) に授業資料の一括ダウンロード、ブラウザの「戻る」対応、締切・時間割ボードなどを追加します。",
      tags: ["JavaScript", "Chrome Extension"],
      repo: "albardoo02/UnipaExtension",
    },
    {
      name: "いちぽるクライアント",
      kind: "Android アプリ",
      description: "広島市立大学「いちぽる」の非公式 Android クライアント。時間割・課題・お知らせ・バス接近情報・出席登録、バックグラウンド同期と通知。",
      tags: ["Kotlin", "Android"],
      repo: "albardoo02/IchipolClient",
    },
    {
      name: "ScriptBlockNext",
      kind: "Minecraft プラグイン",
      description: "ScriptBlockPlus の主要機能を軽量に再実装。MythicMobs・LuckPerms・PlaceholderAPI などと連携し、移行機能つき。",
      tags: ["Kotlin", "Paper"],
      repo: "albardoo02/ScriptBlockNext",
    },
    {
      name: "MythicEditor",
      kind: "Web ツール",
      description: "MythicMobs のアイテム設定を GUI で作成するツール。",
      tags: ["JavaScript"],
      repo: "albardoo02/MythicEditor",
    },
    {
      name: "hcu.jp",
      kind: "Web",
      description: "このサイト。GitHub API の実データでグラフを描くポートフォリオ。Cloudflare Pages + Pages Functions で動いています。",
      tags: ["React", "TypeScript", "Tailwind CSS", "Cloudflare Pages"],
      repo: "albardoo02/hcu.jp",
    },
  ],
  skills: [
    { label: "Languages", items: ["Java", "Kotlin", "TypeScript", "JavaScript", "Python", "Go", "PHP"] },
    { label: "Minecraft", items: ["Paper / Spigot", "MythicMobs", "Gradle"] },
    { label: "Web", items: ["React", "Next.js", "Vue", "Tailwind CSS"] },
    { label: "Infra", items: ["Docker", "Kubernetes", "Argo CD", "Cloudflare"] },
  ],
  org: "AzisabaNetwork",
  promo: {
    title: "アジ鯖で一緒に遊びませんか？",
    body: `
Minecraft サーバー「アジ鯖 (Azisaba Network)」でプラグイン開発をしています。
多彩なサーバーで遊べるので、ぜひ遊びに来てください！
`,
    address: "azisaba.net",
    website: "https://www.azisaba.net",
  },
};

/**
 * 短縮 URL (hcu.jp/<キー> → 301)。ビルド時に _redirects に変換されます。下位パス (/pc/foo) も引き継ぎます。
 * ページの URL (projects, activity, azisaba) と同じキーは使えません (ビルドエラーになります)
 */
export const redirects: Record<string, string> = {
  pc: "https://ichipol.g.hiroshima-cu.ac.jp/uprx/ShibbolethAuthServlet",
  mobile: "https://ichipol.g.hiroshima-cu.ac.jp/uprx/MobileShibbolethAuthServlet",
  en: "https://yaruzo.gyuto-e.jp/hiroshima-cu/?classg=e-learning-4",
  app: "https://script.google.com/a/macros/aks.hyogo-c.ed.jp/s/AKfycbwp0RTf9eJH9pBzyHbKZlrmzQsL0tUUJTmFowrRY860aoYohoTkh7DrNI7M8BpNncOFuA/exec",
};
