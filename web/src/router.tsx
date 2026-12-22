import { useEffect, useState, type AnchorHTMLAttributes, type MouseEvent } from "react";

export function navigate(to: string) {
  history.pushState(null, "", to);
  dispatchEvent(new PopStateEvent("popstate"));
  scrollTo({ top: 0 });
}

export function usePath() {
  const [path, setPath] = useState(location.pathname.replace(/\/+$/, "") || "/");
  useEffect(() => {
    const on = () => setPath(location.pathname.replace(/\/+$/, "") || "/");
    addEventListener("popstate", on);
    return () => removeEventListener("popstate", on);
  }, []);
  return path;
}

/** サイト内リンク (ページを再読み込みせずに移動) */
export function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  function click(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (href !== location.pathname) navigate(href);
  }
  return <a href={href} onClick={click} {...rest} />;
}
