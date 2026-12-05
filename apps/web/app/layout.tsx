import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OwnStream",
  description: "Super Chat without the 30% cut. QR tips that show up live on your stream.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b0b10" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
