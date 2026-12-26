// W6: tells viewers whether they are watching a real saved run.
// Always visible. Only says "replay" when a real run id is given.
export default function ReplayLabel({ runId }: { runId?: string }) {
  const hasRun = Boolean(runId);

  return (
    <div
      role="status"
      className="pointer-events-none fixed bottom-4 left-4 z-50 max-w-[calc(100vw-2rem)] sm:bottom-6 sm:left-8"
    >
      <div className="flex items-center gap-2.5 border border-line-strong bg-bg/85 px-3 py-2 font-mono text-[10px] leading-4 text-muted backdrop-blur-sm sm:text-[11px]">
        <span
          aria-hidden
          className={
            hasRun
              ? "size-1.5 shrink-0 bg-accent"
              : "size-1.5 shrink-0 border border-subtle"
          }
        />
        {hasRun ? (
          <span>
            REPLAY OF A REAL SAVED RUN <span className="text-subtle">·</span>{" "}
            <span className="text-fg">{runId}</span>
          </span>
        ) : (
          <span>
            NO SAVED RUN LOADED YET <span className="text-subtle">·</span>{" "}
            SHOWING HOSPITAL MAP ONLY
          </span>
        )}
      </div>
    </div>
  );
}
