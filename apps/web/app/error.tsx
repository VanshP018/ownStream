"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-5xl">😵</p>
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-muted">
        Please try again. If you just paid, your payment is safe: tips are confirmed by the payment provider, not this page.
      </p>
      {error.digest && <p className="text-xs text-muted">Reference: {error.digest}</p>}
      <button onClick={reset} className="mt-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110">
        Try again
      </button>
    </main>
  );
}
