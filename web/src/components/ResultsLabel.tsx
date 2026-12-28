// Tells viewers honestly what numbers they are looking at. Always visible on
// /results (it sits in the sticky top bar). The numbers are real engine results
// on the practice and gate sets, and on the final exam once
// runs/final-results.json exists (finalShown).
export default function ResultsLabel({ model, finalShown }: { model: string; finalShown: boolean }) {
  return (
    <div role="status" className="border-b border-line">
      <div className="mx-auto flex w-full max-w-[1440px] items-center gap-2.5 px-4 py-2 font-mono text-[10px] leading-4 text-muted sm:px-8 sm:text-[11px]">
        <span aria-hidden className="size-1.5 shrink-0 bg-accent" />
        {finalShown ? (
          <span className="min-w-0">
            <span className="text-fg">REAL RESULTS</span> <span className="text-subtle">·</span> practice, gate and
            final-exam sets <span className="text-subtle">·</span>{" "}
            <span className="text-fg">final exam results shown</span> <span className="text-subtle">·</span>{" "}
            <span className="text-fg">{model}</span>
          </span>
        ) : (
          <span className="min-w-0">
            <span className="text-fg">REAL RESULTS</span> <span className="text-subtle">·</span> practice and gate
            sets <span className="text-subtle">·</span> <span className="text-fg">final exam not run yet</span>{" "}
            <span className="text-subtle">·</span> <span className="text-fg">{model}</span>
          </span>
        )}
      </div>
    </div>
  );
}
