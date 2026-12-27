import type { Metadata, Viewport } from "next";
import { Inter_Tight, JetBrains_Mono } from "next/font/google";
import SiteHeader from "@/components/SiteHeader";
import PageLabel from "@/components/PageLabel";
import { currentRun, currentRunIsReal } from "@/lib/currentRun";
import { currentResults } from "@/lib/currentResults";
import "./globals.css";

const sans = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  display: "swap",
});

const mono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "AutoPatch",
  description:
    "AutoPatch traps a hacker inside a made-up hospital network, checks that patient care still works, and learns from fixes that failed.",
};

export const viewport: Viewport = {
  themeColor: "#08090b",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} h-full`}>
      <body className="flex min-h-full flex-col overflow-x-clip bg-bg text-fg">
        {/* Sticky top bar. W6: the honesty label is in it, so it is always
            visible and never covers the replay buttons. It shows the replay
            label on /dashboard, the results label on /results, and a plain
            "simulation only" label on /. The replay label says TEST DATA
            unless lib/currentRun.ts picks a real run. The results label
            says the numbers are real (lib/currentResults.ts) and whether the
            final exam results are shown yet. */}
        <div className="sticky top-0 z-50 bg-bg/90 backdrop-blur-sm">
          <SiteHeader />
          <PageLabel
            replay={{ isReal: currentRunIsReal, hospital: currentRun.hospital, model: currentRun.model }}
            results={{ model: currentResults.model, finalShown: currentResults.final !== null }}
          />
        </div>
        {children}
      </body>
    </html>
  );
}
