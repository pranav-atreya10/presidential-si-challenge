"use client";
// Picks the honesty label for the page you are on (always visible, in the
// sticky top bar):
//   /dashboard -> the replay label (W6)
//   /results   -> the results label
//   anything else (the landing page) -> a plain "simulation only" label
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import ReplayLabel from "./ReplayLabel";
import ResultsLabel from "./ResultsLabel";
import SimulationLabel from "./SimulationLabel";

export default function PageLabel({
  replay,
  results,
}: {
  replay: ComponentProps<typeof ReplayLabel>;
  results: ComponentProps<typeof ResultsLabel>;
}) {
  const pathname = usePathname();
  if (pathname.startsWith("/dashboard")) return <ReplayLabel {...replay} />;
  if (pathname.startsWith("/results")) return <ResultsLabel {...results} />;
  return <SimulationLabel />;
}
