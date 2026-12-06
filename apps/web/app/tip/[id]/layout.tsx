import type { Metadata } from "next";

// Private page: never shown in search results.
export const metadata: Metadata = { title: "Tip status", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
