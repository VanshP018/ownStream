import Link from "next/link";
import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import { Logo } from "@/components/logo";
import { Backdrop, CenteredShell, StatusOrb } from "@/components/shell";
import { serverApi } from "@/lib/api";
import { pageMeta } from "@/lib/site";
import { TipForm, type TipPageConfig } from "./tip-form";

type Props = { params: Promise<{ handle: string }>; searchParams: Promise<{ src?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const page = await serverApi<TipPageConfig>(`/api/c/${encodeURIComponent(handle)}`);
  if (!page) return { title: "Creator not found", robots: { index: false } };
  const name = page.displayName || `@${page.handle}`;
  return pageMeta({
    title: `Support ${name}`,
    description: page.bio
      ? `${page.bio} Send ${name} a tip with UPI and your message appears live on stream.`
      : `Send ${name} a tip with UPI and your message appears live on stream.`,
    path: `/@${page.handle}`,
  });
}

export default async function TipPage({ params, searchParams }: Props) {
  const { handle } = await params;
  const { src } = await searchParams;
  const page = await serverApi<TipPageConfig>(`/api/c/${encodeURIComponent(handle.toLowerCase())}`);

  if (!page) {
    return (
      <CenteredShell>
        <div className="text-center">
          <StatusOrb>🤷</StatusOrb>
          <h1 className="display mt-6 text-2xl text-gradient">Creator not found</h1>
          <p className="mt-2 text-muted">Double-check the link or QR code on stream.</p>
        </div>
      </CenteredShell>
    );
  }

  return (
    <>
      <Backdrop tone="ember" />
      <main className="mx-auto min-h-dvh max-w-md px-4 pt-6 pb-4">
        <div className="mb-8 flex justify-center">
          <Logo size="sm" />
        </div>
        {page.demoMode && (
          <p className="mb-6 rounded-full border border-warn/30 bg-warn/10 px-4 py-2 text-center text-xs text-warn">
            <b>Test mode</b> · no real money is charged
          </p>
        )}
        <header className="mb-7 text-center">
          <div className="relative mx-auto mb-4 h-20 w-20">
            <div className="absolute inset-0 animate-[spin_8s_linear_infinite] rounded-full bg-[conic-gradient(from_0deg,var(--color-brand),var(--color-brand-2),#ff4d6d,var(--color-brand))] blur-[2px]" />
            <div className="absolute inset-[3px] grid place-items-center rounded-full bg-panel text-3xl font-medium text-ink">
              {page.displayName.slice(0, 1).toUpperCase()}
            </div>
            <span className="absolute -right-1 bottom-1 flex items-center gap-1 rounded-full border border-bg bg-red-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
              <span className="live-dot h-1 w-1 rounded-full bg-white" />
              LIVE
            </span>
          </div>
          <h1 className="display text-3xl">
            <span className="display-dim">Support </span>
            <span className="text-gradient">{page.displayName}</span>
          </h1>
          {page.bio && <p className="mt-2 text-sm text-muted">{page.bio}</p>}
        </header>
        {page.acceptingTips ? (
          <TipForm handle={page.handle} config={page} source={src} />
        ) : (
          <p className="glass rounded-[var(--radius-panel)] p-7 text-center text-muted">
            {page.displayName} is still setting up payments. Check back soon!
          </p>
        )}
        {/* Who the payment goes to, and the policies: what Razorpay reviewers check on a merchant's page. */}
        <p className="mt-6 text-center text-xs leading-relaxed text-faint">
          Your tip is paid directly to <span className="text-muted">{page.displayName}</span> through Razorpay, a secure payment
          gateway. ownStream never holds the money. Tips are voluntary and generally non-refundable. Messages may be moderated by the
          creator; your tip still reaches them even if a message isn&apos;t shown.
        </p>
        <p className="mt-2 text-center text-xs text-faint">
          <Link href="/terms" className="hover:text-muted">
            Terms
          </Link>
          {" · "}
          <Link href="/refunds" className="hover:text-muted">
            Refunds
          </Link>
          {" · "}
          <Link href="/privacy" className="hover:text-muted">
            Privacy
          </Link>
          {" · "}
          <Link href="/contact" className="hover:text-muted">
            Contact
          </Link>
        </p>
        <Footer compact />
      </main>
    </>
  );
}
