import type { CSSProperties } from "react";
import HospitalMap from "@/components/HospitalMap";
import CornerMarks from "@/components/CornerMarks";
import { sampleHospital } from "@/lib/hospital";

const pad = (n: number) => String(n).padStart(2, "0");
const label = (zone: string) => zone.replaceAll("_", " ");
const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

export default function Home() {
  const h = sampleHospital;

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-28 sm:px-8">
      {/* Hero */}
      <section className="grid gap-8 py-12 sm:py-20 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <p className="rise-in font-mono text-[11px] text-muted" style={delay(0)}>
            12 / 24 / 26
          </p>
          <h1
            className="rise-in mt-6 text-[40px] leading-[1.02] font-light tracking-[-0.03em] text-balance sm:text-[64px] lg:text-[80px]"
            style={delay(60)}
          >
            Trap the hacker.
            <br />
            <span className="text-muted">Keep care running.</span>
          </h1>
          <p
            className="rise-in mt-8 max-w-[52ch] text-[16px] leading-[1.6] text-muted text-pretty sm:text-[17px]"
            style={delay(120)}
          >
            When a hacker gets into a hospital network, AutoPatch works out
            which connections to cut, checks with math that nurses can still
            reach patient charts and medicine pumps, and learns from every fix
            that failed. Tested on made-up hospital networks.
          </p>
        </div>
        <ol className="hidden self-start justify-self-end font-mono text-[11px] leading-6 text-subtle lg:col-span-4 lg:block">
          <li>
            <span className="text-fg">01</span> Map
          </li>
          <li>02 Trap</li>
          <li>03 Check</li>
          <li>04 Learn</li>
        </ol>
      </section>

      {/* Map + side list */}
      <section
        aria-label="Hospital map"
        className="rise-in grid gap-6 lg:grid-cols-12"
        style={delay(180)}
      >
        <div className="relative h-[60vh] min-h-[420px] border border-line bg-panel lg:col-span-9">
          <CornerMarks />
          <div className="absolute top-4 left-4 z-10 font-mono text-[11px] text-muted">
            FIG. 01 <span className="text-subtle">/</span> {h.id.toUpperCase()}{" "}
            <span className="text-subtle">/</span> {h.mode.toUpperCase()} MODE
          </div>
          <div className="absolute inset-0">
            <HospitalMap hospital={h} />
          </div>
        </div>

        <aside className="font-mono text-[12px] lg:col-span-3">
          <h2 className="border-b border-line pb-3 text-[11px] text-muted">
            ZONES <span className="text-subtle">[{pad(h.zones.length)}]</span>
          </h2>
          <ul>
            {h.zones.map((zone, i) => {
              const hacked = zone === h.infected;
              const guarded = h.protect.includes(zone);
              return (
                <li
                  key={zone}
                  className="flex items-center gap-3 border-b border-line py-2.5"
                >
                  <span className="text-subtle tabular-nums">{pad(i + 1)}</span>
                  <span className={hacked ? "text-danger" : "text-fg"}>
                    {label(zone)}
                  </span>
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

          <h2 className="mt-8 border-b border-line pb-3 text-[11px] text-muted">
            MUST KEEP WORKING{" "}
            <span className="text-subtle">[{pad(h.must_work.length)}]</span>
          </h2>
          <ul>
            {h.must_work.map((m, i) => (
              <li key={m.name} className="border-b border-line py-2.5">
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
        </aside>
      </section>
    </main>
  );
}
