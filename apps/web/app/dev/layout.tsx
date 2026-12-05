import { notFound } from "next/navigation";

/** The mock checkout exists only for local development; production builds return 404. */
export default function DevLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();
  return children;
}
