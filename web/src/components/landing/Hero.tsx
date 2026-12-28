// 01 · Hero: headline, one-sentence explanation, the dashboard button, and the
// looping network drawing.
import Link from "next/link";
import type { CSSProperties } from "react";
import CornerMarks from "@/components/CornerMarks";
import HeroNetwork from "./HeroNetwork";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

export function PrimaryCta({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/dashboard"
      className={`group inline-flex h-12 items-center gap-3 bg-accent pr-5 pl-6 text-[15px] font-medium text-bg transition-[background-color,transform] duration-150 [-webkit-tap-highlight-color:transparent] hover:bg-[#9d90ff] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent active:scale-[0.98] ${className}`}
    >
      Open the dashboard
      <span aria-hidden className="transition-transform duration-200 ease-out group-hover:translate-x-1">
        →
      </span>
    </Link>
  );
}

export default function Hero() {
  return (
    <section aria-labelledby="hero-title" className="grid items-center gap-x-8 gap-y-12 py-12 sm:py-20 lg:grid-cols-12">
      <div className="lg:col-span-6">
        <p className="rise-in font-mono text-[11px] tracking-[0.04em] text-muted" style={delay(0)}>
          <span className="text-fg">01</span>
          <span className="text-subtle"> · </span>NETWORK CONTAINMENT
        </p>
        <h1
          id="hero-title"
          className="rise-in mt-6 text-[40px] leading-[1.02] font-light tracking-[-0.03em] text-balance sm:text-[64px] lg:text-[76px]"
          style={delay(60)}
        >
          Trap the hacker.
          <br />
          <span className="text-muted">Keep services running.</span>
        </h1>
        <p
          className="rise-in mt-8 max-w-[50ch] text-[16px] leading-[1.6] text-muted text-pretty sm:text-[17px]"
          style={delay(120)}
        >
          AutoPatch checks proposed cuts against two requirements in a simulated network: protected zones
          stay out of reach, and listed services stay connected. The hospital case study shows the checker
          and human approval in action.
        </p>
        <div className="rise-in mt-10 flex flex-wrap items-center gap-x-8 gap-y-5" style={delay(180)}>
          <div>
            <PrimaryCta />
            <p className="mt-3 font-mono text-[11px] text-subtle">No sign-in. Runs in your browser.</p>
          </div>
          <Link
            href="/briefing"
            className="self-start pt-3.5 text-[15px] text-fg underline decoration-line-strong underline-offset-[6px] transition-colors duration-150 hover:decoration-fg focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-accent"
          >
            Walk through the demo
          </Link>
        </div>
      </div>

      <figure className="rise-in relative border border-line bg-panel/60 lg:col-span-6" style={delay(240)}>
        <CornerMarks />
        <figcaption className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5 font-mono text-[10px] tracking-[0.06em] text-subtle">
          <span>SKETCH · SAMPLE HOSPITAL</span>
          <span className="hidden sm:inline">NOT A SAVED RUN</span>
        </figcaption>
        <div className="px-3 pt-4 pb-2 sm:px-6">
          <HeroNetwork />
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-2 border-t border-line px-4 py-3 font-mono text-[10px] tracking-[0.04em] text-muted">
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-2 rounded-full bg-danger" /> HACKER
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="h-3 w-[3px] bg-accent" /> WALL (CUT CONNECTION)
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="h-[2px] w-3 bg-care" /> PATIENT CARE STILL WORKING
          </li>
        </ul>
      </figure>
    </section>
  );
}
