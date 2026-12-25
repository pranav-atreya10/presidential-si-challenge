// W6: tells viewers honestly what they are watching. Always visible.
// Says "REPLAY OF A REAL SAVED RUN" only when the run comes from /runs and is
// not marked as test data (see lib/currentRun.ts). Otherwise it says TEST DATA.
export default function ReplayLabel({
  isReal,
  hospital,
  model,
}: {
  isReal: boolean;
  hospital: string;
  model: string;
}) {
  return (
    <div
      role="status"
      className="border-b border-line"
    >
      <div className="mx-auto flex w-full max-w-[1440px] items-center gap-2.5 px-4 py-2 font-mono text-[10px] leading-4 text-muted sm:px-8 sm:text-[11px]">
        <span
          aria-hidden
          className={isReal ? "size-1.5 shrink-0 bg-accent" : "size-1.5 shrink-0 border border-subtle"}
        />
        {isReal ? (
          <span className="min-w-0 truncate">
            REPLAY OF A REAL SAVED RUN <span className="text-subtle">·</span>{" "}
            <span className="text-fg">{hospital}</span> <span className="text-subtle">·</span>{" "}
            <span className="text-fg">{model}</span>
          </span>
        ) : (
          <span className="min-w-0">
            <span className="text-fg">TEST DATA</span> <span className="text-subtle">·</span> NOT A
            REAL SAVED RUN <span className="text-subtle">·</span> {hospital}
          </span>
        )}
      </div>
    </div>
  );
}
