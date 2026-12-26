"use client";
// Top bar: name, page links, "simulation only", and the "Open dashboard" button.
// The current page's link is bright, with a violet line under it, and tells
// screen readers aria-current="page".
// Wide screens: one row. Phones (below md): the page links move to a second
// row, so nothing scrolls sideways and the dashboard button stays visible.
// The dashboard button is hidden on /dashboard itself (you are already there).
import Link from "next/link";
import { usePathname } from "next/navigation";

const pages = [
  { href: "/", label: "OVERVIEW" },
  { href: "/dashboard", label: "DASHBOARD" },
  { href: "/try", label: "TRY IT" },
  { href: "/results", label: "RESULTS" },
] as const;

const isCurrent = (href: string, pathname: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);

export default function SiteHeader() {
  const pathname = usePathname();
  const onDashboard = isCurrent("/dashboard", pathname);

  return (
    <header className="border-b border-line">
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 sm:px-8 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-x-8">
        {/* Name */}
        <Link
          href="/"
          className="col-start-1 row-start-1 flex h-14 min-w-0 items-center gap-2.5 focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <span className="text-[17px] font-medium tracking-[-0.01em] text-fg">AutoPatch</span>
          <span className="hidden truncate font-mono text-[11px] text-muted xl:inline">
            [ Hospital Network Defense ]
          </span>
        </Link>

        {/* Page links: second row on phones, middle of the bar on wide screens */}
        <nav
          aria-label="Pages"
          className="col-span-2 row-start-2 -mx-4 h-10 border-t border-line px-1.5 sm:-mx-8 sm:px-5 md:col-span-1 md:col-start-2 md:row-start-1 md:mx-0 md:h-14 md:border-t-0 md:px-0"
        >
          <ul className="flex h-full">
            {pages.map((p) => {
              const current = isCurrent(p.href, pathname);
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

        {/* Right side: simulation note + dashboard button */}
        <div className="col-start-2 row-start-1 flex h-14 items-center gap-3 sm:gap-5 md:col-start-3">
          <span className="shrink-0 font-mono text-[10px] text-subtle sm:text-[11px]">SIMULATION ONLY</span>
          {!onDashboard && <DashboardButton />}
        </div>
      </div>
    </header>
  );
}

// Primary call to action. Solid violet, small radius.
// Hover: a lighter fill sweeps in from the left and the arrow nudges right.
// Press: the button shrinks a little (0.97) for a quick, firm "click".
// Reduced motion: no movement and no sweep animation, only the color change.
function DashboardButton() {
  return (
    <Link
      href="/dashboard"
      className={[
        "group relative inline-flex h-8 shrink-0 items-center gap-1.5 overflow-hidden rounded-[2px] bg-accent pr-2.5 pl-3",
        "text-[13px] leading-none font-medium tracking-[-0.005em] whitespace-nowrap text-bg",
        "transition-transform duration-[120ms] ease-[var(--ease-out)] active:scale-[0.97]",
        "motion-reduce:transition-none motion-reduce:active:scale-100",
        "focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent",
        "[-webkit-tap-highlight-color:transparent]",
      ].join(" ")}
    >
      <span
        aria-hidden
        className="absolute inset-0 origin-left scale-x-0 bg-white/20 transition-transform duration-200 ease-[var(--ease-out)] group-hover:scale-x-100 group-focus-visible:scale-x-100 motion-reduce:scale-x-100 motion-reduce:opacity-0 motion-reduce:transition-opacity motion-reduce:group-hover:opacity-100 motion-reduce:group-focus-visible:opacity-100"
      />
      <span className="relative">
        <span className="sm:hidden">Dashboard</span>
        <span className="hidden sm:inline">Open dashboard</span>
      </span>
      <span
        aria-hidden
        className="relative transition-transform duration-150 ease-[var(--ease-out)] group-hover:translate-x-[3px] group-active:translate-x-[5px] motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-active:translate-x-0"
      >
        →
      </span>
    </Link>
  );
}
