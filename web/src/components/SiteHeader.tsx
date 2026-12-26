import Link from "next/link";

export default function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8">
        <Link href="/" className="flex min-w-0 items-baseline gap-2.5">
          <span className="text-[17px] font-medium tracking-[-0.01em] text-fg">
            AutoPatch
          </span>
          <span className="hidden truncate font-mono text-[11px] text-muted sm:inline">
            [ Hospital Network Defense ]
          </span>
        </Link>
        <span className="shrink-0 font-mono text-[11px] text-subtle">
          SIMULATION ONLY
        </span>
      </div>
    </header>
  );
}
