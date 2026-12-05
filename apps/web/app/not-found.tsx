import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-5xl">🔎</p>
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="text-muted">Check the link or QR code and try again.</p>
      <Link href="/" className="mt-2 rounded-xl border border-line bg-panel-2 px-4 py-2.5 text-sm font-semibold hover:bg-line">
        Go home
      </Link>
    </main>
  );
}
