// Landing page. Explains AutoPatch in nine short sections, plus the demo video. The live replay
// lives on /dashboard.
import AiAndMath from "@/components/landing/AiAndMath";
import DemoVideo from "@/components/landing/DemoVideo";
import FinalCta from "@/components/landing/FinalCta";
import Hero from "@/components/landing/Hero";
import HowItLearns from "@/components/landing/HowItLearns";
import HowItWorks from "@/components/landing/HowItWorks";
import Problem from "@/components/landing/Problem";
import Safety from "@/components/landing/Safety";
import ScrollReveal from "@/components/landing/ScrollReveal";
import WhatExists from "@/components/landing/WhatExists";
import WhoDecides from "@/components/landing/WhoDecides";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-8 sm:px-8">
      <Hero />
      <DemoVideo />
      <Problem />
      <HowItWorks />
      <AiAndMath />
      <WhoDecides />
      <HowItLearns />
      <WhatExists />
      <Safety />
      <FinalCta />
      <ScrollReveal />
    </main>
  );
}
