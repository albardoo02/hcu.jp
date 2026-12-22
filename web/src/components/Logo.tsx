import { Link } from "../router";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2.5 ${className}`}>
      <img src="/favicon.svg" alt="" className="size-9 rounded-xl ring-1 ring-line/15" />
      <span className="text-lg font-bold tracking-tight text-fg">
        hcu<span className="text-gradient">.jp</span>
      </span>
    </Link>
  );
}
