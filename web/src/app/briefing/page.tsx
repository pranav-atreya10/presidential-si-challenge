import type { Metadata } from "next";
import { currentResults } from "@/lib/currentResults";
import { currentRun } from "@/lib/currentRun";
import Briefing from "./Briefing";

export const metadata: Metadata = {
  title: "AutoPatch briefing",
  description: "Follow the simulated hospital routes and see how AutoPatch checks a proposed fix.",
};

export default function BriefingPage() {
  const gate = currentResults.gate;
  return (
    <Briefing
      evidence={{
        gateCases: gate.hospitals,
        baseline: gate.rounds[0].score,
        selected: gate.inUse[gate.inUse.length - 1],
        practiceCases: currentResults.practice.hospitals,
      }}
      savedRunPassed={currentRun.result === "passed"}
    />
  );
}
