import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
const archivo = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font" });
export const metadata: Metadata = {
  title: { default: "RRC", template: "%s | RRC" },
  description: "RRC leaderboards: most activity time wins.",
};
export const viewport: Viewport = { themeColor: "#0f3468" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={archivo.variable}><body>{children}</body></html>;
}
