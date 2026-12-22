import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { FestiveLayer } from "@/components/FestiveLayer";
import { seasonOf } from "@/lib/season";
import "./globals.css";
import "./season.css";

// The season is worked out per request, so no page can stay festive past its date.
export const dynamic = "force-dynamic";
const archivo = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font" });
export const metadata: Metadata = {
  title: { default: "RRC", template: "%s | RRC" },
  description: "RRC leaderboards: most activity time wins.",
};
export const viewport: Viewport = { themeColor: "#0f3468" };
export default function Layout({ children }: { children: React.ReactNode }) {
  const season = seasonOf();
  return (
    <html lang="en" className={archivo.variable} data-season={season ?? undefined} suppressHydrationWarning>
      <body>{children}{season && <FestiveLayer season={season} />}</body>
    </html>
  );
}
