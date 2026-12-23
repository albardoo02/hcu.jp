# hcu.jp

albardoo02 のポートフォリオサイト。Cloudflare Pages で動きます。

| ページ | 内容 |
| --- | --- |
| `/` | 自己紹介・スキル |
| `/projects` | 制作物 (Works)・ピン留めリポジトリ・貢献したリポジトリ |
| `/activity` | GitHub の活動グラフ (コントリビューション・言語・時間帯) |
| `/azisaba` | Azisaba Network の紹介 |

グラフは GitHub API の実データです。旧 `.htaccess` の短縮 URL (`/pc`, `/mobile`, `/en`, `/app`) も 301 で維持しています。

## 構成

```
web/                                 React 19 + Vite + Tailwind CSS v4 (SPA)
functions/api/public/portfolio.ts    GitHub データを返す Pages Function (古いデータを即返して裏で更新)
shared/github-core.ts                GitHub API の取得処理
pages/site.config.ts                 自己紹介・Works・Skills・宣伝文・短縮 URL・OGP
```

表示内容の編集は **`pages/site.config.ts` だけ** で完結します。

### マイクラ演出

本文の右に余白がある画面 (幅約 1200px 以上) では右端にブロックの柱が立ち、`pages/site.config.ts` の `minecraft` のスキンを着たプレイヤーが乗ります (余白に合わせてブロックの大きさが変わります)。
下にスクロールすると足元のブロックを掘り (ヒビ → 破壊 → 落下)、上にスクロールするとブロックを置いて積み上がります。
スキンとマントは `functions/api/skin.ts` が UUID で取得して同一オリジンで返します (1 日キャッシュ)。Mojang が Cloudflare からのアクセスを拒否したときは mc-heads.net などのミラーを使います。
ブロックのテクスチャは `web/src/craft/textures.ts` でコードから生成した自作ピクセルアートです。
three.js / skinview3d は表示するときだけ遅延読み込みし、`prefers-reduced-motion` のときは表示しません。

### 配色

配色はライト (白 × グレー、アクセントに水色) が標準で、右上のボタンでダークに切り替えられます (選択は localStorage に保存)。
色は `web/src/styles.css` の `:root` (ライト) と `.dark` (ダーク) の変数で一括管理しています。短縮 URL はビルド時に `_redirects` に変換され、`/pc/foo` のような下位パスも転送先に付きます。

## デプロイ

Cloudflare Pages の Git 連携で、push すると自動でビルド・公開されます。
設定手順 (ビルド設定・GITHUB_TOKEN・カスタムドメイン・旧 Tunnel 構成からの移行) は **[docs/cloudflare.md](docs/cloudflare.md)** にまとめています。

- Build command: `npm run build` / Build output directory: `dist`
- Secret: `GITHUB_TOKEN` (任意、fine-grained の Public repositories read-only)

## 開発

```bash
npm install
echo "GITHUB_TOKEN=github_pat_..." > .dev.vars   # 任意 (.gitignore 済み)
npm run dev        # http://localhost:5173 (API は wrangler :8788 に転送)
npm run preview    # ビルドして本番同様に http://localhost:8788 で確認
npm run deploy     # wrangler で直接デプロイ (要 wrangler login)
```

ページを増やすときは `web/src/App.tsx` の `ROUTES` と `web/src/components/Layout.tsx` の `NAV` に追加し、
`vite.config.ts` の `PAGES` (短縮 URL との衝突チェック) にも足してください。
