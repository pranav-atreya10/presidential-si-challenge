// Tells viewers honestly what numbers they are looking at. Always visible on
// /results (it sits in the sticky top bar). Says TEST DATA until a real results
// file is picked in lib/currentResults.ts.
export default function ResultsLabel({
  isReal,
  model,
  madeAt,
}: {
  isReal: boolean;
  model: string;
  madeAt: string;
}) {
  return (
    <div role="status" className={isReal ? "border-b border-line" : "border-b border-line-strong bg-panel"}>
      <div className="mx-auto flex w-full max-w-[1440px] items-center gap-2.5 px-4 py-2 font-mono text-[10px] leading-4 text-muted sm:px-8 sm:text-[11px]">
        <span
          aria-hidden
          className={isReal ? "size-1.5 shrink-0 bg-accent" : "size-1.5 shrink-0 border border-fg/70"}
        />
        {isReal ? (
          <span className="min-w-0 truncate">
            REAL SAVED RESULTS <span className="text-subtle">·</span>{" "}
            <span className="text-fg">{model}</span> <span className="text-subtle">·</span>{" "}
            <span className="text-fg">{madeAt.slice(0, 10)}</span>
          </span>
        ) : (
          <span className="min-w-0">
            <span className="text-fg">TEST DATA · NOT REAL RESULTS</span>{" "}
            <span className="text-subtle">·</span> made-up numbers until the engine saves its results
          </span>
        )}
      </div>
    </div>
  );
}
