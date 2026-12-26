"use client";
// Top bar: name, page links, and "simulation only".
// The current page's link is bright, with a violet line under it, and tells
// screen readers aria-current="page".
import Link from "next/link";
import { usePathname } from "next/navigation";

const pages = [
  { href: "/", label: "REPLAY" },
  { href: "/results", label: "RESULTS" },
] as const;

export default function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8">
        <div className="flex min-w-0 items-center gap-5 sm:gap-8">
          <Link
            href="/"
            className="flex min-w-0 items-baseline gap-2.5 focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-accent"
          >
            <span className="text-[17px] font-medium tracking-[-0.01em] text-fg">AutoPatch</span>
            <span className="hidden truncate font-mono text-[11px] text-muted lg:inline">
              [ Hospital Network Defense ]
            </span>
          </Link>
          <nav aria-label="Pages" className="self-stretch">
            <ul className="flex h-full">
              {pages.map((p) => {
                const current = p.href === "/" ? pathname === "/" : pathname.startsWith(p.href);
                return (
                  <li key={p.href} className="h-full">
                    <Link
                      href={p.href}
                      aria-current={current ? "page" : undefined}
                      className={[
                        "relative flex h-full items-center px-2.5 font-mono text-[11px] tracking-[0.08em] transition-colors duration-150 sm:px-3 [-webkit-tap-highlight-color:transparent]",
                        "focus-visible:outline-1 focus-visible:-outline-offset-8 focus-visible:outline-accent",
                        current ? "text-fg" : "text-muted hover:text-fg",
                      ].join(" ")}
                    >
                      {p.label}
                      <span
                        aria-hidden
                        className={`absolute inset-x-2.5 -bottom-px h-px sm:inset-x-3 ${current ? "bg-accent" : "bg-transparent"}`}
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
        <span className="shrink-0 font-mono text-[10px] text-subtle sm:text-[11px]">
          <span className="sm:hidden">SIMULATION</span>
          <span className="hidden sm:inline">SIMULATION ONLY</span>
        </span>
      </div>
    </header>
  );
}
