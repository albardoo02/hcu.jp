import { useEffect, type ComponentType } from "react";
import { Layout } from "./components/Layout";
import { Link, usePath } from "./router";
import { Home } from "./pages/Home";
import { Projects } from "./pages/Projects";
import { Activity } from "./pages/Activity";
import { Azisaba } from "./pages/Azisaba";
import { PageTitle } from "./components/ui";

/** ページ一覧。ここに足すと URL が増えます (pages/site.config.ts の短縮 URL と重ならないように) */
export const ROUTES: Record<string, { title: string; page: ComponentType }> = {
  "/": { title: "", page: Home },
  "/projects": { title: "Projects", page: Projects },
  "/activity": { title: "Activity", page: Activity },
  "/azisaba": { title: "Azisaba", page: Azisaba },
};

const SITE = "albardoo02 — hcu.jp";

export function App() {
  const path = usePath();
  const route = ROUTES[path];
  useEffect(() => {
    document.title = route ? (route.title ? `${route.title} — ${SITE}` : SITE) : `Not Found — ${SITE}`;
  }, [route]);
  const Page = route?.page ?? NotFound;
  return <Layout path={path}><Page key={path} /></Layout>;
}

function NotFound() {
  return (
    <PageTitle eyebrow="404" title="ページが見つかりません">
      <Link href="/" className="text-accent hover:text-fg">トップへ戻る →</Link>
    </PageTitle>
  );
}
