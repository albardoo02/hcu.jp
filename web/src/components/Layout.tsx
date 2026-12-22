import { useEffect, useState, type ReactNode } from "react";
import { Github, Menu, Moon, Sun, X } from "lucide-react";
import { Logo } from "./Logo";
import { Link } from "../router";
import { usePortfolio } from "../data";
import { useTheme } from "../theme";
import { ScrollCraft } from "../craft/ScrollCraft";

export const NAV = [
  { href: "/", label: "Home" },
  { href: "/projects", label: "Projects" },
  { href: "/activity", label: "Activity" },
  { href: "/azisaba", label: "Azisaba" },
] as const;

export function Layout({ path, children }: { path: string; children: ReactNode }) {
  const { data } = usePortfolio();
  const [open, setOpen] = useState(false);
  const { theme, toggle } = useTheme();
  useEffect(() => setOpen(false), [path]);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line/10 bg-page/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
          <Logo />
          <nav className="hidden items-center gap-1 sm:flex">
            {NAV.map((n) => <NavLink key={n.href} {...n} active={path === n.href} />)}
          </nav>
          <div className="flex-1" />
          {data && (
            <a href={data.profile.url} target="_blank" rel="noopener noreferrer" className="btn-ghost hidden py-2 sm:inline-flex">
              <Github className="size-4" /> GitHub
            </a>
          )}
          <button className="btn-ghost p-2" onClick={toggle}
            aria-label={theme === "dark" ? "ライトモードにする" : "ダークモードにする"} title={theme === "dark" ? "ライトモード" : "ダークモード"}>
            {theme === "dark" ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </button>
          <button className="btn-ghost p-2 sm:hidden" onClick={() => setOpen(!open)} aria-label="メニュー" aria-expanded={open}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
        {open && (
          <nav className="grid gap-1 border-t border-line/10 px-5 py-3 sm:hidden">
            {NAV.map((n) => <NavLink key={n.href} {...n} active={path === n.href} />)}
          </nav>
        )}
      </header>
      <ScrollCraft />
      <main className="mx-auto min-h-[70dvh] max-w-6xl px-5 pb-24 pt-10 sm:pt-14">{children}</main>
      <footer className="border-t border-line/10 py-10 text-center text-xs text-fg-4">
        <p>© {new Date().getFullYear()} {data?.profile.login ?? "albardoo02"} · hcu.jp</p>
        {data && <p className="mt-1">GitHub データ更新: {new Date(data.fetchedAt).toLocaleString("ja-JP")}</p>}
      </footer>
    </>
  );
}

function NavLink({ href, label, active }: { href: string; label: string; active: boolean }) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={`rounded-lg px-3 py-1.5 text-sm transition ${active ? "bg-line/[0.07] text-fg" : "text-fg-3 hover:bg-line/5 hover:text-fg"}`}>
      {label}
    </Link>
  );
}
