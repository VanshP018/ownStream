import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Onest } from "next/font/google";
import "./globals.css";

// Self-hosted at build time by next/font (no runtime request to Google; CSP stays 'self').
const onest = Onest({ subsets: ["latin"], variable: "--font-onest", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-face", display: "swap" });

export const metadata: Metadata = {
  title: "ownStream: Super Chat without the 30% cut",
  description: "QR tips that pop up live on your stream. Verified UPI payments, Hinglish-aware moderation, OBS overlays.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#060606" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${onest.variable} ${mono.variable}`}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
