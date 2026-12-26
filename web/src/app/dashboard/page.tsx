// Dashboard: the live demo. Replays one saved run on the sample hospital
// (map, tries, approve and undo), then lists the hospital's zones and the
// patient-care services that must keep working, and the notes reader (P5):
// AI-suggested must-work items from plain notes, which a person confirms.
// No sign-in: anyone with the link can open it.
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import NotesReader from "@/components/NotesReader";
import Replay from "@/components/Replay";
import { currentHospital, currentRun, currentRunIsReal } from "@/lib/currentRun";
import { notesExamples } from "@/lib/notesReader";

export const metadata: Metadata = {
  title: "Dashboard · AutoPatch",
  description:
    "Live demo: watch AutoPatch trap a hacker in a made-up hospital network, try fixes, and keep patient care working.",
};

const pad = (n: number) => String(n).padStart(2, "0");
const label = (zone: string) => zone.replaceAll("_", " ");
const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

export default function Dashboard() {
  const h = currentHospital;

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-28 sm:px-8">
      {/* Short dashboard heading */}
      <section className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 py-8 sm:py-10">
        <div className="min-w-0">
          <p className="rise-in font-mono text-[11px] text-muted" style={delay(0)}>
            DASHBOARD <span className="text-subtle">·</span> {currentRun.hospital}
          </p>
          <h1
            className="rise-in mt-3 text-[28px] leading-[1.1] font-light tracking-[-0.02em] text-balance sm:text-[36px]"
            style={delay(60)}
          >
            Live demo <span className="text-subtle">·</span>{" "}
            <span className="text-muted">sample hospital</span>
          </h1>
        </div>
        <p
          className="rise-in max-w-[48ch] text-[14px] leading-[1.6] text-muted text-pretty"
          style={delay(120)}
        >
          Step through each try. Red is the hacker, green is patient care that still works. When a
          fix needs a person, approve or reject it, and undo it if you change your mind.
        </p>
      </section>

      {/* Replay: map + controls + tries panel (P3) */}
      <div className="rise-in" style={delay(180)}>
        <Replay run={currentRun} hospital={h} isReal={currentRunIsReal} />
      </div>

      {/* Hospital facts, compact */}
      <section
        aria-label="Hospital zones and patient care"
        className="mt-14 grid gap-8 font-mono text-[12px] sm:grid-cols-2 lg:grid-cols-12"
      >
        <div className="lg:col-span-5">
          <h2 className="border-b border-line pb-3 text-[11px] text-muted">
            ZONES <span className="text-subtle">[{pad(h.zones.length)}]</span>
          </h2>
          <ul className="grid grid-cols-1 gap-x-6 min-[480px]:grid-cols-2">
            {h.zones.map((zone, i) => {
              const hacked = zone === h.infected;
              const guarded = h.protect.includes(zone);
              return (
                <li key={zone} className="flex items-center gap-3 border-b border-line py-2">
                  <span className="text-subtle tabular-nums">{pad(i + 1)}</span>
                  <span className={hacked ? "text-danger" : "text-fg"}>{label(zone)}</span>
                  {hacked ? (
                    <span className="ml-auto border border-danger/50 px-1.5 text-[10px] leading-4 text-danger">
                      HACKED
                    </span>
                  ) : guarded ? (
                    <span className="ml-auto border border-line-strong px-1.5 text-[10px] leading-4 text-muted">
                      PROTECT
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="lg:col-span-4 lg:col-start-7">
          <h2 className="border-b border-line pb-3 text-[11px] text-muted">
            MUST KEEP WORKING <span className="text-subtle">[{pad(h.must_work.length)}]</span>
          </h2>
          <ul>
            {h.must_work.map((m, i) => (
              <li key={m.name} className="border-b border-line py-2">
                <div className="flex items-start gap-3">
                  <span className="text-subtle tabular-nums">{pad(i + 1)}</span>
                  <span className="text-care">{m.name}</span>
                </div>
                <div className="mt-1 pl-[calc(2ch+0.75rem)] text-[11px] text-subtle">
                  {label(m.from)} → {label(m.to)} :{m.port}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* P5 (E9): notes -> must-work list. A person confirms each item. */}
      <NotesReader examples={notesExamples} hospitalMustWork={h.must_work} />
    </main>
  );
}
