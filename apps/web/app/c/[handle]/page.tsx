import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import { serverApi } from "@/lib/api";
import { TipForm, type TipPageConfig } from "./tip-form";

type Props = { params: Promise<{ handle: string }>; searchParams: Promise<{ src?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const page = await serverApi<TipPageConfig>(`/api/c/${encodeURIComponent(handle)}`);
  return { title: page ? `Support ${page.displayName} · OwnStream` : "Creator not found" };
}

export default async function TipPage({ params, searchParams }: Props) {
  const { handle } = await params;
  const { src } = await searchParams;
  const page = await serverApi<TipPageConfig>(`/api/c/${encodeURIComponent(handle.toLowerCase())}`);

  if (!page) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-5xl">🤷</p>
        <h1 className="text-xl font-semibold">Creator not found</h1>
        <p className="text-muted">Double-check the link or QR code on stream.</p>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-dvh max-w-md px-4 py-8">
      <header className="mb-6 text-center">
        <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-brand to-brand-2 text-2xl font-bold text-white">
          {page.displayName.slice(0, 1).toUpperCase()}
        </div>
        <h1 className="text-2xl font-bold">Support {page.displayName}</h1>
        {page.bio && <p className="mt-1 text-sm text-muted">{page.bio}</p>}
      </header>
      {page.acceptingTips ? (
        <TipForm handle={page.handle} config={page} source={src} />
      ) : (
        <p className="rounded-2xl border border-line bg-panel p-6 text-center text-muted">
          {page.displayName} is still setting up payments. Check back soon!
        </p>
      )}
      <p className="mt-8 text-center text-xs text-muted">
        Payments are processed securely by a licensed payment gateway. Tips are non-refundable. Messages may be
        moderated by the creator; your tip still reaches them even if a message isn&apos;t shown.
      </p>
      <Footer />
    </main>
  );
}
