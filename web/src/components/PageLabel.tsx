"use client";
// Picks the honesty label for the page you are on (always visible, in the
// sticky top bar): the results label on /results, the replay label (W6)
// everywhere else.
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import ReplayLabel from "./ReplayLabel";
import ResultsLabel from "./ResultsLabel";

export default function PageLabel({
  replay,
  results,
}: {
  replay: ComponentProps<typeof ReplayLabel>;
  results: ComponentProps<typeof ResultsLabel>;
}) {
  const pathname = usePathname();
  return pathname.startsWith("/results") ? <ResultsLabel {...results} /> : <ReplayLabel {...replay} />;
}
