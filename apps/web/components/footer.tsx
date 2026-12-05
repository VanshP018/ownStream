import Link from "next/link";

export function Footer() {
  return (
    <footer className="mx-auto flex max-w-3xl flex-wrap justify-center gap-x-5 gap-y-2 px-6 py-8 text-xs text-muted">
      <Link href="/terms" className="hover:text-ink">Terms</Link>
      <Link href="/privacy" className="hover:text-ink">Privacy</Link>
      <Link href="/refunds" className="hover:text-ink">Refunds &amp; Cancellation</Link>
      <Link href="/contact" className="hover:text-ink">Contact</Link>
    </footer>
  );
}
