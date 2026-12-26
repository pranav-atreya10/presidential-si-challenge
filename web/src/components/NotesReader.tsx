"use client";

// P5 (E9): "Notes -> must-work list" panel on the dashboard.
//
// Left: the plain-English notes. Right: what the AI suggested, from the
// notes reader's SAVED output file. A person confirms or rejects each item,
// then confirms the whole list. Items the validator (plain code) threw out
// are shown with its reason.
//
// The site cannot run the AI live. Confirming only changes this page: nothing
// is sent or saved, and a reload resets it.
import { useState } from "react";
import type { ReactNode } from "react";
import CornerMarks from "@/components/CornerMarks";
import type { MustWork } from "@/lib/hospital";
import { sameConnection, type NotesExample, type Rejected } from "@/lib/notesReader";

type Choice = "yes" | "no" | undefined;
type State = { choices: Choice[]; done: boolean };

const pad = (n: number) => String(n).padStart(2, "0");
const words = (z: string) => z.replaceAll("_", " ");
const route = (m: { from: string; to: string; port: number }) => `${words(m.from)} → ${words(m.to)} :${m.port}`;

function Btn({
  children,
  onClick,
  primary,
  pressed,
  disabled,
  label,
}: {
  children: ReactNode;
  onClick: () => void;
  primary?: boolean;
  pressed?: boolean;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      aria-label={label}
      disabled={disabled}
      className={[
        "inline-flex min-h-11 items-center justify-center gap-2 border px-4 py-2.5 font-mono text-[11px] leading-4 tracking-[0.08em]",
        "transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.2,0,0,1)] active:translate-y-px",
        "motion-reduce:transition-none motion-reduce:active:translate-y-0 [-webkit-tap-highlight-color:transparent]",
        "focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent",
        "disabled:cursor-not-allowed disabled:opacity-40 disabled:active:translate-y-0",
        primary || pressed
          ? "border-accent/70 bg-accent-soft text-fg enabled:hover:border-accent enabled:hover:bg-accent/25"
          : "border-line-strong bg-bg text-muted enabled:hover:border-fg/40 enabled:hover:text-fg",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function Head({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3 font-mono text-[11px] text-muted">
      <h3 className="min-w-0">{children}</h3>
      {right ? <span className="shrink-0 text-[10px] text-subtle">{right}</span> : null}
    </div>
  );
}

/** A thrown-out item, written as well as we can from whatever the AI sent. */
function rejectedLine(r: Rejected) {
  const it = r.item;
  if (typeof it !== "object" || it === null || Array.isArray(it)) return { name: JSON.stringify(it), where: "" };
  const o = it as Record<string, unknown>;
  const name = typeof o.name === "string" && o.name.trim() ? o.name : "(no name)";
  const z = (v: unknown) => (typeof v === "string" && v ? words(v) : "?");
  const port = o.port === undefined || o.port === null ? "no port" : `:${JSON.stringify(o.port)}`;
  return { name, where: `${z(o.from)} → ${z(o.to)} ${port}` };
}

export default function NotesReader({
  examples,
  hospitalMustWork,
}: {
  examples: NotesExample[];
  hospitalMustWork: MustWork[];
}) {
  const [active, setActive] = useState(examples[0].id);
  const [states, setStates] = useState<Record<string, State>>(() =>
    Object.fromEntries(examples.map((e) => [e.id, { choices: e.items.map(() => undefined), done: false }])),
  );

  const ex = examples.find((e) => e.id === active) ?? examples[0];
  const st = states[ex.id];
  const left = st.choices.filter((c) => c === undefined).length;
  const kept = ex.items.filter((_, i) => st.choices[i] === "yes");

  const set = (next: Partial<State>) => setStates((s) => ({ ...s, [ex.id]: { ...s[ex.id], ...next } }));
  const choose = (i: number, c: Choice) =>
    set({ choices: st.choices.map((old, j) => (j === i ? (old === c ? undefined : c) : old)) });

  // Compare the confirmed list with the sample hospital's real must_work list.
  const extra = kept.filter((k) => !hospitalMustWork.some((m) => sameConnection(k, m)));
  const missing = hospitalMustWork.filter((m) => !kept.some((k) => sameConnection(k, m)));

  return (
    <section aria-labelledby="notes-title" className="mt-20">
      {/* Heading */}
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] text-muted">
            NOTES READER <span className="text-subtle">·</span> E9
          </p>
          <h2 id="notes-title" className="mt-3 text-[22px] leading-[1.2] font-light tracking-[-0.01em] text-balance sm:text-[26px]">
            Notes <span className="text-subtle">→</span> <span className="text-muted">must-work list</span>
          </h2>
        </div>
        <p className="max-w-[56ch] text-[14px] leading-[1.6] text-muted text-pretty">
          Staff write plain notes, not network rules. A small AI turns the notes into a must-work list. Code
          throws out items that are clearly broken. Then a person must confirm every item before the list is
          used.
        </p>
      </div>

      {/* Honesty strip: where the data comes from */}
      <div role="note" className="mt-6 border border-line px-3 py-2.5 font-mono text-[10px] leading-4 text-muted sm:text-[11px]">
        <div className="flex items-start gap-2.5">
          <span aria-hidden className={ex.isReal ? "mt-[5px] size-1.5 shrink-0 bg-accent" : "mt-[5px] size-1.5 shrink-0 border border-subtle"} />
          {ex.isReal ? (
            <span className="min-w-0">
              SAVED OUTPUT FROM <span className="text-fg">{ex.model}</span> <span className="text-subtle">·</span>{" "}
              <span className="whitespace-nowrap">{ex.madeAt.slice(0, 10)}</span> <span className="text-subtle">·</span>{" "}
              <span className="whitespace-nowrap">{ex.seconds.toFixed(1)} S</span>
            </span>
          ) : (
            <span className="min-w-0">
              <span className="text-fg">TEST DATA</span> <span className="text-subtle">·</span> NOT FROM A REAL MODEL
              RUN
            </span>
          )}
        </div>
        <p className="mt-1.5 font-sans text-[12px] leading-5 text-subtle text-pretty">
          The website cannot run the AI live. It shows the file the notes reader saved when we ran it on our own
          computer.
        </p>
      </div>

      {/* Example picker */}
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Choose the notes">
        {examples.map((e) => (
          <Btn key={e.id} pressed={e.id === ex.id} onClick={() => setActive(e.id)}>
            {e.title.toUpperCase()}
          </Btn>
        ))}
      </div>
      <p className="mt-3 text-[13px] leading-5 text-muted text-pretty">{ex.about}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left: the notes */}
        <div className="relative min-w-0 border border-line-strong bg-panel p-4 lg:col-span-5">
          <CornerMarks />
          <Head right={ex.notesFile.split("/").pop()}>NOTES</Head>
          <pre className="mt-3 font-mono text-[12px] leading-[1.7] break-words whitespace-pre-wrap text-fg/90">
            {ex.notesText}
          </pre>
        </div>

        {/* Right: the checklist */}
        <div key={ex.id} className="replay-in relative min-w-0 border border-line-strong bg-panel p-4 lg:col-span-7">
          <CornerMarks />
          <Head right="A PERSON DECIDES">
            AI SUGGESTS <span className="text-subtle">[{pad(ex.items.length)}]</span>
          </Head>

          <ul>
            {ex.items.map((it, i) => {
              const c = st.choices[i];
              return (
                <li key={`${it.from}-${it.to}-${it.port}`} className="flex flex-wrap items-start gap-x-4 gap-y-3 border-b border-line py-3">
                  <span className="pt-0.5 font-mono text-[12px] text-subtle tabular-nums">{pad(i + 1)}</span>
                  <div className="min-w-0 flex-1 basis-48">
                    <p className={c === "no" ? "text-[14px] leading-5 text-subtle line-through" : "text-[14px] leading-5 text-fg"}>
                      {it.name}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-muted">{route(it)}</p>
                    <p className="mt-1.5 font-mono text-[10px] tracking-[0.08em]">
                      {c === "yes" ? (
                        <span className="text-fg">✓ CONFIRMED BY YOU</span>
                      ) : c === "no" ? (
                        <span className="text-muted">✕ REJECTED BY YOU</span>
                      ) : (
                        <span className="text-subtle">WAITING FOR YOU</span>
                      )}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Btn
                      pressed={c === "yes"}
                      disabled={st.done}
                      label={`Confirm: ${it.name}`}
                      onClick={() => choose(i, "yes")}
                    >
                      CONFIRM
                    </Btn>
                    <Btn
                      pressed={c === "no"}
                      disabled={st.done}
                      label={`Reject: ${it.name}`}
                      onClick={() => choose(i, "no")}
                    >
                      REJECT
                    </Btn>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Items the validator threw out */}
          <div className="mt-6">
            <Head right="CODE, NOT AI">
              THROWN OUT BY THE VALIDATOR <span className="text-subtle">[{pad(ex.rejected.length)}]</span>
            </Head>
            {ex.rejected.length === 0 ? (
              <p className="py-3 text-[13px] leading-5 text-subtle text-pretty">
                Nothing thrown out. Every suggestion used real zones, a valid port and no repeats. That does not mean
                it is right: a person still checks it.
              </p>
            ) : (
              <ul>
                {ex.rejected.map((r, i) => {
                  const l = rejectedLine(r);
                  return (
                    <li key={i} className="border-b border-line py-3">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <span className="text-[14px] leading-5 text-subtle line-through">{l.name}</span>
                        <span className="border border-danger/50 px-1.5 font-mono text-[10px] leading-4 text-danger">
                          INVALID
                        </span>
                      </div>
                      {l.where ? <p className="mt-1 font-mono text-[11px] text-subtle">{l.where}</p> : null}
                      <ul className="mt-2 space-y-1">
                        {r.reasons.map((why) => (
                          <li key={why} className="flex gap-2 text-[13px] leading-5 text-danger">
                            <span aria-hidden className="mt-[9px] h-px w-2 shrink-0 bg-danger" />
                            <span className="text-pretty">{why}</span>
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Confirm the whole list */}
          <div className="mt-6 border-t border-line-strong pt-4">
            <div role="status" aria-live="polite" aria-atomic="true">
              {st.done ? (
                <div key="done" className="replay-in">
                  <p className="text-[15px] leading-6 text-fg">
                    List confirmed by you <span className="text-subtle">·</span> {kept.length} item
                    {kept.length === 1 ? "" : "s"}
                  </p>
                  {kept.length > 0 ? (
                    <ul className="mt-2">
                      {kept.map((k) => (
                        <li key={`${k.from}-${k.to}-${k.port}`} className="flex flex-wrap items-baseline gap-x-3 py-1 text-[13px] leading-5">
                          <span className="text-care">{k.name}</span>
                          <span className="font-mono text-[11px] text-subtle">{route(k)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[13px] leading-5 text-muted">
                      No items kept. The must-work list would have to be typed by hand.
                    </p>
                  )}
                  {extra.length === 0 && missing.length === 0 ? (
                    <p className="mt-2 text-[13px] leading-5 text-muted text-pretty">
                      This matches the sample hospital&apos;s real must-work list.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1">
                      {extra.map((k) => (
                        <li key={`x-${k.from}-${k.to}-${k.port}`} className="flex gap-2 text-[13px] leading-5 text-danger">
                          <span aria-hidden className="mt-[9px] h-px w-2 shrink-0 bg-danger" />
                          <span className="text-pretty">
                            Not in the sample hospital&apos;s real list: {k.name} ({route(k)}). AutoPatch would protect a
                            connection nobody needs.
                          </span>
                        </li>
                      ))}
                      {missing.map((m) => (
                        <li key={`m-${m.from}-${m.to}-${m.port}`} className="flex gap-2 text-[13px] leading-5 text-danger">
                          <span aria-hidden className="mt-[9px] h-px w-2 shrink-0 bg-danger" />
                          <span className="text-pretty">
                            Missing: {m.name} ({route(m)}). A fix could break it and still pass the check.
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <p key="open" className="text-[13px] leading-5 text-muted text-pretty">
                  {left > 0
                    ? `Confirm or reject every item first. ${left} item${left === 1 ? "" : "s"} still need${left === 1 ? "s" : ""} your answer.`
                    : `Ready. ${kept.length} of ${ex.items.length} items will be kept.`}
                </p>
              )}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {st.done ? (
                <Btn onClick={() => set({ done: false })}>CHANGE MY ANSWERS</Btn>
              ) : (
                <Btn primary disabled={left > 0} onClick={() => set({ done: true })}>
                  CONFIRM LIST
                </Btn>
              )}
            </div>
          </div>

          <details className="group mt-6 border-t border-line pt-3">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-mono text-[10px] tracking-[0.08em] text-muted hover:text-fg [&::-webkit-details-marker]:hidden">
              <span aria-hidden className="inline-block transition-transform duration-150 group-open:rotate-90 motion-reduce:transition-none">
                ›
              </span>
              SHOW THE MODEL&apos;S EXACT REPLY
            </summary>
            <pre className="mt-2 max-h-72 overflow-auto overscroll-contain border border-line bg-bg p-3 font-mono text-[11px] leading-[1.6] text-muted">
              {ex.rawReply}
            </pre>
          </details>

          <p className="mt-4 border-t border-line pt-3 text-[12px] leading-5 text-subtle text-pretty">
            Simulation: confirming only changes this page. Nothing is sent or saved, and reloading resets it. On our
            computer, the same step is <span className="font-mono text-[11px]">confirm.py</span>.
          </p>
        </div>
      </div>
    </section>
  );
}
