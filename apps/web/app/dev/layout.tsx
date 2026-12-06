import { notFound } from "next/navigation";
import { connection } from "next/server";

/**
 * The simulated checkout exists for local development and for an explicit public demo
 * (DEMO_MODE=true, read at request time). Otherwise production returns 404.
 */
// Secret overlay / dev pages: never indexed.
export const metadata: import("next").Metadata = { robots: { index: false, follow: false } };

export default async function DevLayout({ children }: { children: React.ReactNode }) {
  await connection();
  if (process.env.NODE_ENV === "production" && process.env.DEMO_MODE !== "true") notFound();
  return children;
}
