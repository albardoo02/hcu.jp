import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { portfolio, redirects, site } from "./pages/site.config.ts";

/**
 * Cloudflare Pages 用のビルド:  npm run build → dist
 * API は functions/ (Pages Functions) が担当する。
 */

/** web/src/App.tsx の ROUTES と同じもの (短縮 URL との衝突チェック用) */
const PAGES = ["projects", "activity", "azisaba", "api", "assets"];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function cloudflarePages(): Plugin {
  return {
    name: "cloudflare-pages",
    transformIndexHtml(html) {
      const avatar = `https://github.com/${portfolio.github}.png`;
      const meta = [
        `<meta name="description" content="${esc(site.description)}" />`,
        `<link rel="canonical" href="${esc(site.url)}/" />`,
        `<meta property="og:type" content="profile" />`,
        `<meta property="og:title" content="${esc(site.title)}" />`,
        `<meta property="og:description" content="${esc(site.description)}" />`,
        `<meta property="og:url" content="${esc(site.url)}/" />`,
        `<meta property="og:image" content="${avatar}" />`,
        `<meta name="twitter:card" content="summary" />`,
      ].join("\n    ");
      return html
        .replace(/\s*<meta name="robots" content="noindex" \/>/, "")
        .replace(/<title>.*?<\/title>/, `<title>${esc(site.title)}</title>\n    ${meta}`);
    },
    generateBundle() {
      // 短縮 URL: /pc と /pc/* (下位パスを引き継ぐ。クエリ付きの転送先はそのまま)
      const lines = Object.entries(redirects).flatMap(([k, to]) => {
        const key = k.toLowerCase().replace(/^\/+|\/+$/g, "");
        if (!/^[a-z0-9._-]+$/.test(key)) throw new Error(`redirects: "${k}" は使えないキーです`);
        if (PAGES.includes(key)) throw new Error(`redirects: "${k}" はページの URL と重なっています`);
        // Cloudflare Pages の _redirects は https か相対パスしか転送できない
        if (!to.startsWith("https://")) throw new Error(`redirects: "${k}" の転送先は https:// で始めてください`);
        const sub = to.includes("?") ? to : `${to.replace(/\/$/, "")}/:splat`;
        return [`/${key} ${to} 301`, `/${key}/* ${sub} 301`];
      });
      this.emitFile({ type: "asset", fileName: "_redirects", source: lines.join("\n") + "\n" });
      this.emitFile({
        type: "asset",
        fileName: "_headers",
        source: [
          "/*",
          "  X-Content-Type-Options: nosniff",
          "  Referrer-Policy: strict-origin-when-cross-origin",
          "  X-Frame-Options: DENY",
          "/assets/*",
          "  Cache-Control: public, max-age=31536000, immutable",
          "",
        ].join("\n"),
      });
    },
  };
}

export default defineConfig({
  root: "web",
  plugins: [react(), tailwindcss(), cloudflarePages()],
  // three.js (マイクラ演出) は広い画面でだけ遅延読み込みするので、チャンクが大きくても初期表示には影響しない
  build: { outDir: "../dist", emptyOutDir: true, chunkSizeWarningLimit: 600 },
  server: {
    port: 5173,
    // /api は `npm run dev:functions` で起動した wrangler (Pages Functions) に転送
    proxy: { "/api": { target: "http://localhost:8788", changeOrigin: false } },
  },
});
