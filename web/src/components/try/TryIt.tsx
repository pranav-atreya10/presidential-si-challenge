"use client";
// "Try it yourself" (/try). Pick a hospital, cut connections on the map or in
// the list, and the simple browser check (lib/browserCheck.ts) answers at
// once: is the hacker trapped, and does patient care still work?
import { useId, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import CornerMarks from "@/components/CornerMarks";
import { check, connections, safeFixExists, type Block, type Connection } from "@/lib/browserCheck";
import type { MustWork } from "@/lib/hospital";
import { tryHospitals } from "@/lib/tryHospitals";
import TryMap, { lineLook, type LineLook } from "./TryMap";

const label = (zone: string) => zone.replaceAll("_", " ");
const pad = (n: number) => String(n).padStart(2, "0");
const ports = (c: Connection) =>
  c.ports.length === 0
    ? "no open port"
    : c.ports.map(([lo, hi]) => (lo === 1 && hi === 65535 ? "all ports" : lo === hi ? `:${lo}` : `:${lo}–${hi}`)).join(", ");
const careLine = (m: MustWork) => `${label(m.from)} → ${label(m.to)}`;

/** Toggles before the "no safe fix" hint shows up. */
const HINT_AFTER = 6;

export default function TryIt() {
  const [pick, setPick] = useState(0);
  const [cuts, setCuts] = useState<Set<string>>(new Set());
  const [moves, setMoves] = useState(0);
  const [hover, setHover] = useState<string | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const selectId = useId();

  const { hospital, title } = tryHospitals[pick];
  const conns = useMemo(() => connections(hospital), [hospital]);
  const safe = useMemo(() => safeFixExists(hospital), [hospital]);
  const blocks: Block[] = useMemo(
    () => conns.filter((c) => cuts.has(c.key)).map((c) => ({ from: c.from, to: c.to })),
    [conns, cuts],
  );
  const result = useMemo(() => check(hospital, blocks), [hospital, blocks]);
  const hint = !safe && moves >= HINT_AFTER;
  const answerShown = showAnswer || hint;

  const toggle = (key: string) => {
    setCuts((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    setMoves((m) => m + 1);
  };
  const reset = () => {
    setCuts(new Set());
    setMoves(0);
    setShowAnswer(false);
  };
  const choose = (i: number) => {
    setPick(i);
    reset();
    setHover(null);
  };

  // A key that changes each time the fix starts passing, so the success
  // banner plays its entrance again.
  const passKey = result.passed ? [...cuts].sort().join(",") : "";

  const summary = result.passed
    ? "Hacker trapped and patient care works. This fix passes the simple check."
    : `${result.trapped ? "Hacker trapped." : `Hacker still reaches ${result.reachedProtected.map(label).join(", ")}.`} ${
        result.careOk ? "Patient care works." : `Broken care: ${result.broken.map(careLine).join(", ")}.`
      }`;

  return (
    <section
      aria-label="Try it yourself"
      className="grid gap-6 lg:grid-cols-12"
      data-hospital={hospital.id}
      data-trapped={result.trapped ? "yes" : "no"}
      data-care={result.careOk ? "ok" : "broken"}
      data-passed={result.passed ? "yes" : "no"}
    >
      {/* ---------- map ---------- */}
      <div className="min-w-0 lg:col-span-8">
        <div className="relative h-[58vh] min-h-[440px] border border-line bg-panel lg:h-[640px]">
          <CornerMarks />
          <div className="pointer-events-none absolute top-4 left-4 z-10 font-mono text-[11px] text-muted">
            FIG. 01 <span className="text-subtle">/</span> {hospital.id.toUpperCase()}{" "}
            <span className="text-subtle">/</span> {hospital.mode.toUpperCase()} MODE
          </div>
          <TryMap
            hospital={hospital}
            conns={conns}
            cuts={cuts}
            result={result}
            hover={hover}
            onHover={setHover}
            onToggle={toggle}
          />
          {!result.passed && (
            // Short caption on the map too, so phones see the answer without scrolling.
            <div
              key={`${result.trapped}-${result.careOk}`}
              className="replay-in pointer-events-none absolute top-10 left-4 z-10 max-w-[calc(100%-2rem)] font-mono text-[10px] leading-4 tracking-[0.08em]"
            >
              <span className="text-fg">{cuts.size === 0 ? "NOTHING CUT" : `${cuts.size} CUT`}</span>
              <span className="text-subtle"> · </span>
              {!result.trapped ? (
                <span className="text-danger">
                  HACKER GETS THROUGH · {result.paths.length} PATH{result.paths.length === 1 ? "" : "S"}
                </span>
              ) : (
                <>
                  <span className="text-fg">HACKER TRAPPED</span>
                  <span className="text-subtle"> · </span>
                  <span className="text-danger">CARE BROKEN ({result.broken.length})</span>
                </>
              )}
            </div>
          )}
          {result.passed && (
            <div
              key={passKey}
              role="status"
              className="replay-in pointer-events-none absolute top-11 left-4 z-10 max-w-[calc(100%-2rem)] border border-accent/60 bg-bg/90 px-3 py-2.5 font-mono backdrop-blur-sm"
              style={{ "--delay": "380ms" } as CSSProperties}
            >
              <div className="text-[10px] leading-4 tracking-[0.08em] text-muted">
                YOUR FIX <span className="text-subtle">·</span> PASSED THE SIMPLE CHECK
              </div>
              <div className="mt-1 text-[13px] leading-5 tracking-[0.06em] sm:text-[15px]">
                <span className="text-fg">HACKER TRAPPED</span>
                <span className="text-subtle"> · </span>
                <span className="inline-block text-care">PATIENT CARE WORKS</span>
              </div>
            </div>
          )}
          <Legend />
        </div>
        <p className="mt-3 font-mono text-[11px] leading-5 text-subtle">
          <span className="text-muted">Click or tap a line</span> to cut it. Click it again to put it back.
          Keyboard: use the connection list.
        </p>
      </div>

      {/* ---------- side panel ---------- */}
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-4">
        {/* Hospital picker */}
        <div>
          <label htmlFor={selectId} className="block font-mono text-[11px] text-muted">
            HOSPITAL
          </label>
          <div className="relative mt-2">
            <select
              id={selectId}
              value={pick}
              onChange={(e) => choose(Number(e.target.value))}
              className="h-10 w-full appearance-none rounded-[2px] border border-line-strong bg-panel pr-9 pl-3 font-mono text-[13px] text-fg focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {tryHospitals.map((t, i) => (
                <option key={t.hospital.id} value={i}>
                  {t.title} · {t.hospital.zones.length} zones
                </option>
              ))}
            </select>
            <svg
              aria-hidden
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted"
            >
              <path d="M3 4.5 6 7.5 9 4.5" />
            </svg>
          </div>
          <p className="mt-2 font-mono text-[11px] leading-5 text-subtle">
            {title} <span className="text-subtle">·</span> hacked:{" "}
            <span className="text-danger">{label(hospital.infected)}</span>{" "}
            <span className="text-subtle">·</span> protect: {hospital.protect.map(label).join(", ")}
          </p>
        </div>

        {/* Live status */}
        <div className="relative border border-line bg-panel" aria-label="Live check">
          <CornerMarks />
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5 font-mono text-[11px] text-muted">
            <span>LIVE CHECK</span>
            <span className="tabular-nums">
              CUT <span className="text-fg">{pad(cuts.size)}</span>
              <span className="text-subtle"> / {pad(conns.length)}</span>
            </span>
          </div>
          <dl className="divide-y divide-line font-mono text-[12px]">
            <StatusRow term="HACKER" ok={result.trapped}>
              {result.trapped ? (
                <span className="text-fg">Trapped ✓</span>
              ) : (
                <>
                  <span className="text-danger">
                    Hacker still reaches: {result.reachedProtected.map(label).join(", ")}
                  </span>
                  <ul className="mt-1.5 space-y-0.5 text-[11px] leading-4 text-danger/80">
                    {result.paths.map((p) => (
                      <li key={p.join(">")}>{p.map(label).join(" → ")}</li>
                    ))}
                  </ul>
                </>
              )}
            </StatusRow>
            <StatusRow term="PATIENT CARE" ok={result.careOk}>
              {result.careOk ? (
                <span className="text-care">Care works ✓</span>
              ) : (
                <ul className="space-y-1 text-danger">
                  {result.broken.map((m) => (
                    <li key={m.name}>
                      Broken care: {careLine(m)}
                      <span className="block text-[11px] leading-4 text-danger/75">
                        {m.name} :{m.port}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </StatusRow>
            <div className="flex items-start gap-3 px-4 py-3">
              <dt className="w-[11ch] shrink-0 pt-px text-[11px] text-muted">SAFE FIX EXISTS?</dt>
              <dd className="min-w-0">
                {answerShown ? (
                  <span className="text-fg" data-safe={safe ? "yes" : "no"}>
                    {safe ? "Yes" : "No"}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowAnswer(true)}
                    className="text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    Show answer
                  </button>
                )}
                <span className="mt-1 block text-[11px] leading-4 text-subtle">
                  Yes only if the must-work lines alone keep the hacker away from protected zones.
                </span>
              </dd>
            </div>
          </dl>
          {hint && (
            <p
              role="status"
              className="replay-in mx-4 mb-4 border border-line-strong bg-bg px-3 py-2.5 text-[13px] leading-5 text-fg"
            >
              This hospital has no safe fix: the right answer is to stop and ask a person.
            </p>
          )}
          <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
            <span className="font-mono text-[11px] text-muted tabular-nums">
              {cuts.size === 1 ? "1 connection cut" : `${cuts.size} connections cut`}
            </span>
            <button
              type="button"
              onClick={reset}
              disabled={cuts.size === 0 && moves === 0}
              className="h-8 rounded-[2px] border border-line-strong px-3 font-mono text-[11px] tracking-[0.08em] text-fg transition-colors duration-150 hover:border-accent hover:text-accent active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line-strong disabled:hover:text-fg focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent]"
            >
              RESET
            </button>
          </div>
        </div>

        {/* Connection list: the keyboard way to cut lines */}
        <div>
          <h2 className="flex items-baseline justify-between border-b border-line pb-3 font-mono text-[11px] text-muted">
            <span>
              CONNECTIONS <span className="text-subtle">[{pad(conns.length)}]</span>
            </span>
            <span className="text-subtle">PRESS TO CUT</span>
          </h2>
          <ul>
            {conns.map((c, i) => (
              <ConnRow
                key={c.key}
                n={i + 1}
                c={c}
                cut={cuts.has(c.key)}
                look={lineLook(c, cuts.has(c.key), result)}
                hovered={hover === c.key}
                onHover={setHover}
                onToggle={toggle}
              />
            ))}
          </ul>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {summary}
      </p>
    </section>
  );
}

function StatusRow({ term, ok, children }: { term: string; ok: boolean; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3" data-ok={ok ? "yes" : "no"}>
      <dt className="w-[11ch] shrink-0 pt-px text-[11px] text-muted">{term}</dt>
      <dd key={ok ? "ok" : "bad"} className="verdict-in min-w-0 leading-5">
        {children}
      </dd>
    </div>
  );
}

function ConnRow({
  n,
  c,
  cut,
  look,
  hovered,
  onHover,
  onToggle,
}: {
  n: number;
  c: Connection;
  cut: boolean;
  look: LineLook;
  hovered: boolean;
  onHover: (key: string | null) => void;
  onToggle: (key: string) => void;
}) {
  const tag =
    look === "hacker"
      ? { text: "HACKER", cls: "border-danger/50 text-danger" }
      : look === "broken"
        ? { text: "CARE BROKEN", cls: "border-danger/50 text-danger" }
        : look === "care"
          ? { text: "CARE", cls: "border-care/50 text-care" }
          : null;
  return (
    <li className="border-b border-line">
      <button
        type="button"
        aria-pressed={cut}
        data-conn={c.key}
        aria-label={`${label(c.from)} to ${label(c.to)}${c.care.length ? `, used for ${c.care.map((m) => m.name).join(", ")}` : ""}. ${cut ? "Cut" : "Open"}.`}
        onClick={() => onToggle(c.key)}
        onPointerEnter={(e) => e.pointerType === "mouse" && onHover(c.key)}
        onPointerLeave={(e) => e.pointerType === "mouse" && onHover(null)}
        onFocus={() => onHover(c.key)}
        onBlur={() => onHover(null)}
        className={[
          "group flex w-full items-center gap-3 px-1 py-2.5 text-left font-mono text-[12px] transition-colors duration-150 [-webkit-tap-highlight-color:transparent]",
          "focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-accent",
          cut ? "bg-accent-soft" : hovered ? "bg-white/[0.03]" : "",
        ].join(" ")}
      >
        <span className="w-[2ch] shrink-0 text-subtle tabular-nums">{pad(n)}</span>
        <span className="min-w-0 flex-1">
          <span className={cut ? "text-muted line-through decoration-accent/70" : "text-fg"}>
            {label(c.from)} → {label(c.to)}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] leading-4 text-subtle">
            <span>{ports(c)}</span>
            {tag && <span className={`border px-1.5 text-[10px] leading-4 ${tag.cls}`}>{tag.text}</span>}
          </span>
        </span>
        <Switch on={cut} />
      </button>
    </li>
  );
}

// Small switch: OPEN (grey) or CUT (violet). Decorative; the button carries aria-pressed.
function Switch({ on }: { on: boolean }) {
  return (
    <span aria-hidden className="flex shrink-0 items-center gap-2">
      <span className={`w-[4ch] text-right text-[10px] tracking-[0.08em] ${on ? "text-accent" : "text-subtle"}`}>
        {on ? "CUT" : "OPEN"}
      </span>
      <span
        className={`relative h-4 w-7 rounded-full border transition-colors duration-150 ${on ? "border-accent bg-accent/30" : "border-line-strong"}`}
      >
        <span
          className={`absolute top-1/2 left-[2px] size-2.5 -translate-y-1/2 rounded-full transition-transform duration-150 ease-[var(--ease-out)] motion-reduce:transition-none ${on ? "translate-x-3 bg-accent" : "bg-muted"}`}
        />
      </span>
    </span>
  );
}

function Legend() {
  const items: { look: LineLook | "wall"; text: string }[] = [
    { look: "hacker", text: "HACKER" },
    { look: "care", text: "CARE WORKS" },
    { look: "broken", text: "CARE BROKEN" },
    { look: "wall", text: "YOUR CUT" },
  ];
  return (
    <ul className="pointer-events-none absolute bottom-3 left-4 z-10 flex max-w-[calc(100%-2rem)] flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] text-muted">
      {items.map((it) => (
        <li key={it.text} className="flex items-center gap-1.5">
          <svg aria-hidden width="18" height="10" viewBox="0 0 18 10">
            {it.look === "wall" ? (
              <rect x="7" y="0" width="4" height="10" style={{ fill: "var(--accent)" }} />
            ) : (
              <line
                x1="1"
                y1="5"
                x2="17"
                y2="5"
                strokeWidth="1.5"
                strokeDasharray={it.look === "broken" ? "4 3" : undefined}
                style={{ stroke: it.look === "care" ? "var(--care)" : "var(--danger)" }}
              />
            )}
          </svg>
          {it.text}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <svg aria-hidden width="14" height="10" viewBox="0 0 14 10">
          <rect x="0.5" y="0.5" width="13" height="9" fill="none" stroke="currentColor" />
          <rect x="2.5" y="2.5" width="9" height="5" fill="none" stroke="currentColor" />
        </svg>
        PROTECTED
      </li>
    </ul>
  );
}

