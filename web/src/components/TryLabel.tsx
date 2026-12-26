// Honesty label for /try. Same strip style as ReplayLabel and SimulationLabel.
export default function TryLabel() {
  return (
    <div role="status" className="border-b border-line">
      <div className="mx-auto flex w-full max-w-[1440px] items-center gap-2.5 px-4 py-2 font-mono text-[10px] leading-4 text-muted sm:px-8 sm:text-[11px]">
        <span aria-hidden className="size-1.5 shrink-0 border border-subtle" />
        <span className="min-w-0">
          <span className="text-fg">SIMPLE BROWSER CHECK</span> <span className="text-subtle">·</span> for
          learning <span className="text-subtle">·</span> the real checker uses Z3
        </span>
      </div>
    </div>
  );
}
