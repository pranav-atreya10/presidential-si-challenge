"use client";

// P6 (W5): approve, reject and undo buttons at the end of the replay.
//
// The website NEVER decides the risk level. It only reads `run.result` and
// `run.approval` from the run file (Atharv's engine sets them, job A6):
//   passed + auto          -> applied automatically, with Undo
//   passed + needs_person  -> waits for a person: Approve or Reject
//   no_safe_fix            -> a person decides: keep the original rules and
//                             call the security team, or apply a try anyway
//
// The choice is only page state. Nothing is sent anywhere, and a page reload
// resets it.
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import CornerMarks from "@/components/CornerMarks";
import type { Run } from "@/lib/run";
import type { Step } from "@/components/Replay";

type By = "auto" | "person" | "anyway";

export type Decision =
  | { kind: "pending" }
  | { kind: "applied"; at: number; by: By } // at = step index of the applied try
  | { kind: "original"; why: "undo"; at: number; by: By }
  | { kind: "original"; why: "reject" | "security" };

/** What the page shows before anyone clicks: only from the run file. */
export const initialDecision = (run: Run, last: number): Decision =>
  run.result === "passed" && run.approval === "auto"
    ? { kind: "applied", at: last, by: "auto" }
    : { kind: "pending" };

const passed = (s: Step) => !s.start && s.trapped && s.careOk;

/**
 * What the map shows on the last step, after the choice.
 *   applied  -> that try's rules (walls only if the try passed the check)
 *   original -> step 0, the hospital's own rules
 *   pending  -> the last try, not applied yet (no walls)
 */
export function decisionView(d: Decision, steps: Step[], run: Run) {
  const last = steps.length - 1;
  if (d.kind === "original") return { step: steps[0], label: "ORIGINAL RULES", walls: false };
  if (d.kind === "applied") {
    const s = steps[d.at];
    const how =
      d.by === "auto" ? "APPLIED AUTOMATICALLY" : d.by === "person" ? "APPROVED BY A PERSON" : "APPLIED ANYWAY";
    return { step: s, label: `TRY ${s.index} · ${how}`, walls: passed(s) };
  }
  const s = steps[last];
  return {
    step: s,
    label: run.result === "passed" ? `TRY ${s.index} · NOT APPLIED YET` : `TRY ${s.index}`,
    walls: false,
  };
}

// ---------- plain words ----------
const zoneWords = (z: string) => z.replace(/_/g, " ");
const listWords = (xs: string[]) =>
  xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
const reached = (s: Step) => [...new Set(s.paths.map((p) => p[p.length - 1]))].map(zoneWords);
const reachWords = (s: Step) => {
  const z = reached(s);
  return `The hacker can reach ${z.length} protected zone${z.length === 1 ? "" : "s"}: the ${listWords(z)}.`;
};

/** The dangers of applying a try that did not pass the check. */
function risks(s: Step): string[] {
  const out: string[] = [];
  if (!s.trapped) out.push(`The hacker still gets through to the ${listWords(reached(s))}.`);
  for (const n of s.brokenCare) out.push(`Patient care breaks: ${n}.`);
  return out;
}

const tryShort = (s: Step) =>
  !s.trapped ? "Hacker still gets through" : !s.careOk ? "Patient care breaks" : "Passed the check";

// ---------- pieces ----------
function ActionButton({
  children,
  onClick,
  primary,
  label,
  autoFocusNext,
}: {
  children: ReactNode;
  onClick: () => void;
  primary?: boolean;
  label?: string;
  autoFocusNext?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      data-next-focus={autoFocusNext ? "" : undefined}
      className={[
        "inline-flex min-h-11 items-center justify-center gap-2 border px-4 py-2.5 text-left font-mono text-[11px] leading-4 tracking-[0.08em]",
        "transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.2,0,0,1)] active:translate-y-px",
        "motion-reduce:transition-none motion-reduce:active:translate-y-0 [-webkit-tap-highlight-color:transparent]",
        "focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent",
        primary
          ? "border-accent/70 bg-accent-soft text-fg hover:border-accent hover:bg-accent/25"
          : "border-line-strong bg-bg text-muted hover:border-fg/40 hover:text-fg",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function RiskList({ items }: { items: string[] }) {
  return (
    <ul className="mt-2 space-y-1">
      {items.map((t) => (
        <li key={t} className="flex gap-2 text-[13px] leading-5 text-danger">
          <span aria-hidden className="mt-[9px] h-px w-2 shrink-0 bg-danger" />
          <span className="text-pretty">{t}</span>
        </li>
      ))}
    </ul>
  );
}

// ---------- the panel ----------
export default function ApprovalPanel({
  run,
  steps,
  decision,
  onDecide,
}: {
  run: Run;
  steps: Step[];
  decision: Decision;
  onDecide: (d: Decision) => void;
}) {
  const last = steps.length - 1;
  const fix = steps[last];
  const before = steps[0];
  const [picking, setPicking] = useState<number | null>(null); // no_safe_fix: try chosen to apply anyway
  const boxRef = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);

  // After a click, the clicked button is gone. Put focus on the next useful
  // button so keyboard users do not lose their place.
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    const box = boxRef.current;
    const next =
      box?.querySelector<HTMLButtonElement>("[data-next-focus]") ?? box?.querySelector<HTMLButtonElement>("button");
    next?.focus();
  }, [decision, picking]);

  const act = (d: Decision) => {
    moveFocus.current = true;
    setPicking(null);
    onDecide(d);
  };
  const pick = (i: number | null) => {
    moveFocus.current = true;
    setPicking(i);
  };

  let head: string;
  let body: ReactNode;
  let extra: ReactNode = null;
  let buttons: ReactNode;
  let key: string;

  if (decision.kind === "applied") {
    const s = steps[decision.at];
    key = `applied-${decision.at}-${decision.by}`;
    if (decision.by === "auto") {
      head = "Applied automatically";
      body = "The fix passed the check and touches no zone used for patient care, so AutoPatch applied it. You can undo it.";
    } else if (decision.by === "person") {
      head = "Approved by a person and applied";
      body = "The new rules are in place: the hacker is trapped and patient care works. You can still undo it.";
    } else {
      head = `Try ${s.index} applied anyway by a person`;
      body = "This try did not pass the check. These problems are now live in the simulation:";
      extra = <RiskList items={risks(s)} />;
    }
    buttons = (
      <ActionButton
        primary
        autoFocusNext
        label={`Undo try ${s.index} and go back to the original rules`}
        onClick={() => act({ kind: "original", why: "undo", at: decision.at, by: decision.by })}
      >
        UNDO
      </ActionButton>
    );
  } else if (decision.kind === "original") {
    key = `original-${decision.why}`;
    if (decision.why === "undo") {
      head = "Undone: the original rules are back";
      body = "The hospital is running its own rules again, with no fix.";
      extra = <RiskList items={[reachWords(before)]} />;
      const again = decision;
      buttons = (
        <ActionButton
          primary
          autoFocusNext
          label={`Re-apply try ${steps[again.at].index}`}
          onClick={() => act({ kind: "applied", at: again.at, by: again.by })}
        >
          RE-APPLY FIX
        </ActionButton>
      );
    } else {
      if (decision.why === "reject") {
        head = "Rejected: the original rules stay";
        body = "The fix was not applied. The hospital keeps its own rules.";
      } else {
        head = "Original rules kept. Security team called";
        body = "No try was applied. In a real hospital, this is when the security team steps in.";
      }
      extra = <RiskList items={[reachWords(before)]} />;
      buttons = (
        <ActionButton autoFocusNext onClick={() => act({ kind: "pending" })}>
          GO BACK TO DECIDING
        </ActionButton>
      );
    }
  } else if (run.result === "passed") {
    key = "pending-passed";
    head = "Waiting for a person";
    body = "The fix passed the check, but it touches a zone used for patient care, so a person must approve it first.";
    buttons = (
      <>
        <ActionButton
          primary
          label={`Approve try ${fix.index} and apply it`}
          onClick={() => act({ kind: "applied", at: last, by: "person" })}
        >
          APPROVE
        </ActionButton>
        <ActionButton
          label={`Reject try ${fix.index} and keep the original rules`}
          onClick={() => act({ kind: "original", why: "reject" })}
        >
          REJECT
        </ActionButton>
      </>
    );
  } else if (picking !== null) {
    const s = steps[picking];
    key = `picking-${picking}`;
    head = `Apply try ${s.index} anyway?`;
    body = "This try did not pass the check. If you apply it:";
    extra = <RiskList items={risks(s)} />;
    buttons = (
      <>
        <ActionButton
          autoFocusNext
          onClick={() => act({ kind: "applied", at: picking, by: "anyway" })}
        >
          YES, APPLY TRY {s.index} ANYWAY
        </ActionButton>
        <ActionButton primary onClick={() => pick(null)}>
          CANCEL
        </ActionButton>
      </>
    );
  } else {
    key = "pending-none";
    head = "No safe fix found. A person decides";
    body = "AutoPatch did not find a fix that passed the check. The tries above show what each one did and why it failed.";
    buttons = (
      <div className="flex w-full flex-col gap-4">
        <ActionButton primary onClick={() => act({ kind: "original", why: "security" })}>
          KEEP ORIGINAL RULES AND CALL THE SECURITY TEAM
        </ActionButton>
        <div>
          <div className="font-mono text-[10px] tracking-[0.08em] text-subtle">OR APPLY ONE TRY ANYWAY</div>
          <ul className="mt-2 flex flex-col gap-2">
            {steps.slice(1).map((s, j) => (
              <li key={s.index}>
                <ActionButton
                  label={`Apply try ${s.index} anyway: ${tryShort(s)}`}
                  onClick={() => pick(j + 1)}
                >
                  <span className="text-fg tabular-nums">TRY {s.index}</span>
                  <span className="font-sans text-[13px] tracking-normal">{tryShort(s)}</span>
                </ActionButton>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={boxRef}
      className="replay-in relative mt-5 border border-line-strong bg-panel p-4"
      style={{ "--delay": "300ms" } as CSSProperties}
      data-decision={decision.kind === "original" ? `original-${decision.why}` : decision.kind}
    >
      <CornerMarks />
      <div className="flex items-baseline justify-between gap-3 font-mono text-[10px] tracking-[0.08em] text-muted">
        <span>
          RESULT <span className="text-subtle">·</span> {run.result === "passed" ? "SAFE FIX FOUND" : "NO SAFE FIX"}
        </span>
        <span className="text-subtle">YOUR CHOICE</span>
      </div>

      {/* Stays mounted so screen readers hear each new status. */}
      <div role="status" aria-live="polite" aria-atomic="true">
        <div key={key} className="replay-in">
          <p className="mt-2 text-[15px] leading-6 text-fg">{head}</p>
          <p className="mt-1 text-[13px] leading-5 text-muted text-pretty">{body}</p>
          {extra}
        </div>
      </div>

      <div key={`b-${key}`} className="replay-in mt-4 flex flex-wrap gap-2" style={{ "--delay": "60ms" } as CSSProperties}>
        {buttons}
      </div>

      <p className="mt-4 border-t border-line pt-3 text-[12px] leading-5 text-subtle text-pretty">
        Simulation: nothing is sent to a real network. This choice lives only on this page, and reloading resets it.
      </p>
    </div>
  );
}
