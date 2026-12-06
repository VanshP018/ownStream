import type { Metadata } from "next";

// Private page: never shown in search results.
export const metadata: Metadata = { title: "Set up your page", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
