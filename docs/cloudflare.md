# Cloudflare の設定

hcu.jp は **Cloudflare Pages** (静的ファイル + Pages Functions) で動きます。サーバーや DB は不要です。

```
ブラウザ ─▶ Cloudflare (hcu.jp)
              ├─ /                      dist/ の静的ファイル (React SPA)
              ├─ /pc, /mobile, ...      _redirects による 301 (短縮 URL)
              ├─ /api/public/portfolio  functions/api/public/portfolio.ts → GitHub API (エッジで 1 時間キャッシュ)
              └─ /api/skin              functions/api/skin.ts → Mojang API (1 日キャッシュ)
```

リポジトリ内の設定ファイル:

| ファイル | 内容 |
| --- | --- |
| `wrangler.toml` | プロジェクト名 `hcu-jp`、出力先 `dist`、互換性日付 |
| `.node-version` | ビルドに使う Node.js のバージョン (22) |
| `vite.config.ts` | ビルド時に `dist/_redirects` (短縮 URL) と `dist/_headers` (セキュリティヘッダ・キャッシュ) を生成 |
| `functions/` | Pages Functions (自動で認識されます) |

## 1. Pages プロジェクトを作る (Git 連携)

1. Cloudflare ダッシュボード → **Workers & Pages** → **Create** → **Pages** タブ → **Connect to Git**
2. GitHub の `albardoo02/hcu.jp` を選択
3. ビルド設定

   | 項目 | 値 |
   | --- | --- |
   | Project name | `hcu-jp` (wrangler.toml の `name` と合わせる) |
   | Production branch | `main` (このブランチをマージしてから。先に試すなら `cloudflare-pages`) |
   | Framework preset | None |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Root directory | (空欄) |

4. **Save and Deploy**。`https://hcu-jp.pages.dev` で確認できます

`main` 以外のブランチに push するとプレビュー環境 (`https://<branch>.hcu-jp.pages.dev`) が自動で作られます。

## 2. GITHUB_TOKEN (任意・推奨)

無くても動きますが、コントリビューション数・カレンダー・PR 数・貢献したリポジトリは表示されません。

1. GitHub → Settings → Developer settings → **Fine-grained tokens** → Generate new token
   - Repository access: **Public repositories (read-only)**
   - 追加の権限は不要 (`repo` 権限付きのトークンは非公開リポジトリのコミットまで集計・公開されるので使わない)
2. Cloudflare: プロジェクト → **Settings** → **Variables and Secrets** → Add
   - Type: **Secret**、Name: `GITHUB_TOKEN`、Value: トークン
   - Production と Preview の両方に設定
3. 再デプロイ (Deployments → 最新 → Retry deployment) で反映

CLI の場合: `npx wrangler pages secret put GITHUB_TOKEN --project-name hcu-jp`

## 3. カスタムドメイン hcu.jp

1. プロジェクト → **Custom domains** → **Set up a custom domain** → `hcu.jp`
   - `www.hcu.jp` も使うなら同様に追加 (または Redirect Rules で `www` → apex に転送)
2. hcu.jp が同じ Cloudflare アカウントのゾーンなら DNS (CNAME `hcu.jp` → `hcu-jp.pages.dev`) は自動で作られます

### 旧構成 (Cloudflare Tunnel) から移行する場合

以前は `hcu.jp` / `*.hcu.jp` を Cloudflare Tunnel で自宅サーバに向けていました。Pages に切り替える前に:

1. Zero Trust → Networks → Tunnels → 該当トンネル → **Public Hostname** から `hcu.jp` と `*.hcu.jp` を削除
2. DNS から `hcu.jp` と `*` の CNAME (`<tunnel-id>.cfargotunnel.com`) を削除
3. 上の手順で Custom domain に `hcu.jp` を追加
4. 自宅サーバの `docker compose down` (cloudflared も停止)

## 4. 推奨のゾーン設定 (任意)

- **SSL/TLS** → 暗号化モード: Full (strict)、**Edge Certificates** → Always Use HTTPS: On
- **Speed** → Optimization: 既定のままで OK (JS/CSS はビルド時に圧縮済み)
- **Caching**: 既定のままで OK。`/assets/*` は `_headers` で 1 年キャッシュ、HTML は Pages が毎回最新を返します

## キャッシュについて

- `/api/public/portfolio`: 閲覧者を GitHub の応答待ちにさせない作り (stale-while-revalidate)
  - 1 時間以内の結果があればそのまま、古い結果 (30 日保存) があればそれを返してから裏で更新
  - キャッシュが無いデータセンターでは、ビルド時に作った `dist/portfolio.json` を返してから裏で更新
  - ビルドログに `portfolio.json を作成 (token: なし …)` と出る場合は、`GITHUB_TOKEN` をビルドでも使えるよう
    Variables and Secrets に登録してください (無くても最初の 1 回が簡易表示になるだけで、すぐ最新に置き換わります)
- `/api/skin`: スキン・マント画像を 1 日保存
- `pages/site.config.ts` を変えて再デプロイすると、ポートフォリオのキャッシュは自動で切り替わります
- Cache API はカスタムドメイン (hcu.jp) で有効です。`*.pages.dev` では効かないことがあり、その場合は毎回 GitHub API に問い合わせます

## ローカル / 手動デプロイ

```bash
npm install
echo "GITHUB_TOKEN=github_pat_..." > .dev.vars   # 任意 (.gitignore 済み)
npm run dev        # http://localhost:5173 (Vite + wrangler)
npm run preview    # 本番と同じ構成で http://localhost:8788
npx wrangler login
npm run deploy     # dist を hcu-jp プロジェクトへ直接アップロード
```
