// 07 · What already exists: the honest comparison from spec section 2, and the
// exact claim sentence. Change the claim if the P7 search finds more.
import type { CSSProperties } from "react";
import CornerMarks from "@/components/CornerMarks";
import SectionHead, { sectionClass } from "./SectionHead";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

const ROWS: { name: string; href?: string; does: string; we: string }[] = [
  {
    name: "CloudFix",
    href: "https://arxiv.org/abs/2512.09957",
    does: "AI fixes cloud permission rules, math checks them",
    we: "We handle an attack in progress across a whole network",
  },
  {
    name: "PACE",
    href: "https://doi.org/10.1109/BigData66926.2025.11401967",
    does: "Checks proposed firewall rules against safety conditions and feeds back failures",
    we: "We check whether a compromise is contained and each listed care connection stays open",
  },
  {
    name: "Network repair agents",
    href: "https://arxiv.org/abs/2606.06212",
    does: "AI repairs broken network settings using a checker",
    we: "We trap a hacker, and keep what we learn",
  },
  {
    name: "MITRE segmentation research",
    href: "https://patents.google.com/patent/US12034758B2/en",
    does: "Describes containing a compromise while preserving required mission connections",
    we: "We apply containment and availability checks to a simulated hospital with explicit care needs",
  },
  {
    name: "PRECEPT",
    href: "https://arxiv.org/abs/2611.33519",
    does: "Keeps written security guidance for coding agents if it improves evaluation results",
    we: "We use a separate gate to test short lessons about simulated network decisions",
  },
];

export default function WhatExists() {
  return (
    <section aria-labelledby="exists-title" className={sectionClass}>
      <SectionHead
        n={7}
        id="exists-title"
        label="WHAT ALREADY EXISTS"
        title={
          <>
            Similar tools exist. <span className="text-muted">Here is how ours is different.</span>
          </>
        }
        lead="Prior work covers verified firewall rules, containment that preserves required connections, and lessons that face a separate evaluation."
      />

      <div className="lg:col-span-12">
        <div
          data-reveal
          className="hidden grid-cols-[1fr_1.4fr_1.6fr] gap-6 border-b border-line pb-3 text-[18px] font-medium text-fg md:grid"
        >
          <span>Already built by others</span>
          <span>What it does</span>
          <span>What AutoPatch adds</span>
        </div>
        <ul>
          {ROWS.map((r, i) => (
            <li
              key={r.name}
              data-reveal
              style={delay(i * 60)}
              className="grid gap-2 border-b border-line py-5 md:grid-cols-[1fr_1.4fr_1.6fr] md:gap-6"
            >
              <p className="text-[16px] text-fg">
                {r.href ? (
                  <a
                    href={r.href}
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:decoration-fg focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {r.name}
                  </a>
                ) : (
                  r.name
                )}
              </p>
              <p className="text-[15px] leading-[1.5] text-muted">{r.does}</p>
              <p className="text-[15px] leading-[1.5] text-fg">
                <span className="mr-2 font-mono text-[11px] text-accent md:hidden">US ·</span>
                {r.we}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <blockquote data-reveal className="relative border border-line-strong p-6 sm:p-10 lg:col-span-10">
        <CornerMarks />
        <p className="font-mono text-[11px] text-muted">OUR CLAIM</p>
        <p className="mt-4 text-[22px] leading-[1.35] font-light tracking-[-0.015em] text-balance sm:text-[28px]">
          AutoPatch combines these ideas in a network simulation. It checks containment and required
          connections together. The team evaluated that approach in synthetic hospital scenarios.
        </p>
      </blockquote>
    </section>
  );
}
