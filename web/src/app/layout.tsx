import type { Metadata, Viewport } from "next";
import { Inter_Tight, JetBrains_Mono } from "next/font/google";
import SiteHeader from "@/components/SiteHeader";
import ReplayLabel from "@/components/ReplayLabel";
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
      <body className="flex min-h-full flex-col overflow-x-hidden bg-bg text-fg">
        <SiteHeader />
        {children}
        {/* W6: always visible. No run files exist yet, so no runId. */}
        <ReplayLabel />
      </body>
    </html>
  );
}
