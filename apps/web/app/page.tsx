import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/footer";
import { GlowCard } from "@/components/glow-card";
import { Reveal } from "@/components/effects";
import { SiteNav } from "@/components/site-nav";
import { StepsTimeline } from "@/components/steps-timeline";
import { FlowDiagram, PlatformStrip } from "@/components/home-blocks";
import { LiveDemo } from "@/components/live-demo";
import { PayWheel } from "@/components/pay-wheel";
import { TipPageMock } from "@/components/tip-page-mock";
import { ArrowBubble } from "@/components/ui";
import { DESCRIPTION, FAQ, FEE_PERCENT, jsonLd, PLATFORMS as PLATFORM_NAMES, SITE_NAME, SITE_URL, STREAMING_APPS, SUPPORT_EMAIL, TAGLINE } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", title: `${SITE_NAME}: ${TAGLINE}`, description: DESCRIPTION, url: "/" },
};

/** Structured data for search engines and AI answer engines (schema.org). */
const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/icon.svg`,
      email: SUPPORT_EMAIL,
      contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: SUPPORT_EMAIL, areaServed: "IN", availableLanguage: ["en", "hi"] },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: DESCRIPTION,
      inLanguage: "en-IN",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "SoftwareApplication",
      name: SITE_NAME,
      url: SITE_URL,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: DESCRIPTION,
      featureList: [
        "UPI tips via QR code or link",
        "Live on-stream alerts with supporter messages",
        "Payment verified by signed gateway webhooks",
        "Profanity and spam moderation in English, Hindi and Hinglish",
        `Works with ${STREAMING_APPS.join(", ")}`,
        `Works on ${PLATFORM_NAMES.join(", ")}`,
        "Withdraw to your bank any time",
      ],
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "INR",
        description: `No monthly fee. ${FEE_PERCENT} per tip covers payment-gateway and platform charges.`,
      },
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ],
};


const FEATURES = [
  ["One simple charge", "5% covers payment gateway and platform charges. Nothing else."],
  ["Withdraw any time", "Tips are held safely by Razorpay, never by us. Send them to your bank whenever you like."],
  ["Alerts only for real money", "Fired by the gateway's signed confirmation. Screenshots can't fake one."],
  ["Moderation that speaks Hinglish", "Abuse, links and phone numbers are masked or held for your approval."],
  ["Works with any streaming software", "One browser source in OBS, Streamlabs, XSplit, vMix or Meld."],
  ["Never miss a tip", "If OBS is closed, tips wait and play in order when you're back."],
];

const STEPS = [
  ["Claim your link", "Pick a handle, connect payouts, and set your amounts and filters."],
  ["Add it to OBS", "Paste the alert overlay and QR widget as browser sources."],
  ["Go live", "Viewers scan, pay with UPI, and their message appears seconds later."],
] as const;


export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(STRUCTURED_DATA) }} />
      <SiteNav />
      <main className="overflow-x-clip">
        {/* ───────────── Hero ───────────── */}
        <section className="relative px-4 pt-16 pb-10 text-center sm:pt-24">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px]"
            style={{ background: "radial-gradient(50% 60% at 50% 0%, rgb(255 122 61 / 0.14), transparent 70%)" }}
          />
          <Reveal>
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white/[0.03] py-1.5 pr-3.5 pl-1.5 text-sm text-muted">
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 rounded-full" role="img" aria-label="Y Combinator">
                <rect width="24" height="24" fill="#FB651E" />
                <path d="M7 5.5h2.6L12 10.3l2.4-4.8H17l-3.8 7v6H10.8v-6z" fill="#fff" />
              </svg>
              <span>
                Not backed by <span className="font-medium text-ink">Y Combinator</span>
                <span className="text-brand"> (yet)</span>
              </span>
            </p>
          </Reveal>
          <Reveal delay={80}>
            <h1 className="mx-auto mt-7 max-w-5xl text-[2.6rem] leading-[1.02] font-semibold tracking-[-0.045em] text-ink sm:text-6xl lg:text-[5rem]">
              Super Chat for{" "}
              <em className="font-serif font-normal tracking-[-0.01em] text-brand-2 italic">every</em> stream.
              <br />
              <span className="text-muted">Minus the</span>{" "}
              <span className="relative inline-block whitespace-nowrap">
                30% cut
                <svg className="scribble" viewBox="0 0 200 24" preserveAspectRatio="none" fill="none" aria-hidden>
                  <path
                    d="M3 15c22-5 47-8 74-7 30 1 52 6 80 3 14-1.5 26-4 40-6.5M14 19c40-5 88-7 130-4 20 1.4 34 .8 50-2"
                    pathLength="1"
                    stroke="var(--color-brand)"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>
          </Reveal>
          <Reveal delay={160}>
            <p className="mx-auto mt-7 max-w-[40rem] text-lg leading-relaxed text-pretty text-muted sm:text-[1.2rem]">
              Viewers scan the QR on your stream and pay with any UPI app. A second later their name and message show up live,
              and you keep 95% of it.
            </p>
          </Reveal>
          <Reveal delay={240} className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login"
              className="group btn-sheen inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-[15px] font-semibold text-black transition hover:bg-white"
            >
              Claim your link
              <svg viewBox="0 0 16 16" className="h-4 w-4 transition group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M3 8h10M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
            <Link
              href="#how"
              className="inline-flex items-center gap-2 rounded-full border border-line-strong px-6 py-3 text-[15px] font-medium text-ink transition hover:bg-white/[0.05]"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <circle cx="12" cy="12" r="9" />
                <path d="m10.5 8.8 4.5 3.2-4.5 3.2Z" fill="currentColor" />
              </svg>
              See how it works
            </Link>
          </Reveal>
          <Reveal delay={300}>
            <p className="mt-5 text-sm text-faint">Free to start · {FEE_PERCENT} per tip, no monthly fee · Viewers need no app or account</p>
          </Reveal>

          <Reveal delay={360}>
            <PayWheel />
          </Reveal>
        </section>

        {/* ───────────── Works with ───────────── */}
        <section className="pt-20 pb-8 sm:pt-28 sm:pb-12">
          <p className="mb-12 px-4 text-center text-sm text-faint sm:mb-14">Works with every major streaming platform and broadcasting app</p>
          <PlatformStrip />
        </section>

        {/* ───────────── Statement ───────────── */}
        <section className="px-4 pt-16 pb-20 text-center sm:pt-24 sm:pb-28">
          <Reveal>
            <h2 className="display mx-auto max-w-5xl text-4xl text-ink sm:text-6xl lg:text-7xl">
              Keep <span className="text-brand">95%</span> of every tip.
              <br />
              Alert your audience instantly.
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted">
              Platform Super Chat keeps about 30%. ownStream takes one {FEE_PERCENT} charge that covers the payment gateway and
              the platform. Nothing else.
            </p>
          </Reveal>
        </section>

        {/* ───────────── Tip page showcase ───────────── */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <div className="grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
            <Reveal>
              <p className="text-sm font-medium text-brand">Your tip page</p>
              <h2 className="display mt-3 text-4xl text-ink sm:text-5xl">
                One link. <span className="display-dim">Tipped in seconds.</span>
              </h2>
              <p className="mt-5 max-w-md text-lg text-muted">
                Every creator gets a clean page at <span className="font-mono text-ink">ownstream.in/@you</span>. Viewers pick an
                amount, add a message and pay with any UPI app. No account, no app to install.
              </p>
              <ul className="mt-8 space-y-3 text-[15px] text-ink/90">
                {[
                  "Your own quick amounts and minimum tip",
                  "Messages checked for abuse before they reach your stream",
                  "The alert pops up live, and can be read aloud",
                  "Works on any phone, straight from the QR on stream",
                ].map((x) => (
                  <li key={x} className="flex gap-3">
                    <span aria-hidden className="mt-0.5 text-brand">✓</span>
                    {x}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={120}>
              <TipPageMock />
            </Reveal>
          </div>
        </section>

        {/* ───────────── Watch it work ───────────── */}
        <section id="demo" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:py-24">
          <Reveal className="mb-10 text-center">
            <h2 className="display text-4xl text-ink sm:text-5xl">Watch it work</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-muted">A viewer pays, and their tip pops up on your stream a second later.</p>
          </Reveal>
          <Reveal>
            <LiveDemo />
          </Reveal>
        </section>

        {/* ───────────── Features ───────────── */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:py-24">
          <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
            <Reveal className="lg:sticky lg:top-28 lg:self-start">
              <p className="text-sm font-medium text-brand">Why creators switch</p>
              <h2 className="display mt-3 text-4xl text-ink sm:text-5xl">
                Your audience.
                <br />
                <span className="display-dim">Your money.</span>
              </h2>
              <p className="mt-5 max-w-sm text-muted">Everything you need to get tipped live, and nothing that gets in your way.</p>
            </Reveal>

            <dl className="border-t border-line">
              {FEATURES.map(([title, body], k) => (
                <Reveal key={title} delay={k * 50} className="grid gap-1.5 border-b border-line py-6 sm:grid-cols-[13rem_1fr] sm:gap-8">
                  <dt className="text-[15px] font-semibold tracking-tight text-ink">{title}</dt>
                  <dd className="text-[15px] leading-relaxed text-muted">{body}</dd>
                </Reveal>
              ))}
            </dl>
          </div>
        </section>

        {/* ───────────── How it works ───────────── */}
        <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:py-24">
          <Reveal className="mb-10 text-center">
            <h2 className="display text-4xl text-ink sm:text-5xl">How it works</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-muted">From any UPI app to your stream in about a second.</p>
          </Reveal>
          <Reveal>
            <FlowDiagram />
          </Reveal>
          <div className="mt-16">
            <StepsTimeline steps={STEPS} />
          </div>
        </section>

        {/* ───────────── Pricing ───────────── */}
        <section id="pricing" className="mx-auto max-w-5xl scroll-mt-24 px-4 py-16 sm:py-24">
          <Reveal className="mb-10 text-center">
            <h2 className="display text-4xl text-ink sm:text-5xl">Simple pricing</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-muted">No monthly fee. One charge per tip, only when you get paid.</p>
          </Reveal>
          <Reveal>
            <GlowCard className="glass mx-auto max-w-2xl overflow-hidden rounded-[var(--radius-panel)]">
              <div className="grid gap-8 p-7 sm:grid-cols-[1fr_1.2fr] sm:p-9">
                <div>
                  <p className="text-sm font-medium text-brand">Creator</p>
                  <p className="display mt-3 text-6xl text-ink">{FEE_PERCENT}</p>
                  <p className="mt-2 text-muted">per tip, all-in. You keep 95%.</p>
                  <Link
                    href="/login"
                    className="mt-7 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white"
                  >
                    Get started free
                  </Link>
                </div>
                <ul className="space-y-3 text-[15px] text-ink/90">
                  {[
                    "Covers payment gateway and platform charges",
                    "No monthly or setup fee",
                    "Unlimited tips, alerts and platforms",
                    "Moderation, analytics and CSV export",
                    "Withdraw to your bank any time",
                  ].map((x) => (
                    <li key={x} className="flex gap-3">
                      <span aria-hidden className="mt-0.5 text-ok">✓</span>
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
            </GlowCard>
          </Reveal>
        </section>

        {/* ───────────── Comparison ───────────── */}
        <section id="compare" className="mx-auto max-w-5xl scroll-mt-24 px-4 py-16">
          <Reveal className="mb-10 text-center">
            <h2 className="display text-4xl text-ink sm:text-5xl">
              Built for creators, <span className="display-dim">not platforms</span>
            </h2>
          </Reveal>
          <Reveal>
            <GlowCard className="glass overflow-hidden rounded-[var(--radius-panel)]">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs tracking-wide text-faint uppercase">
                    <th className="px-5 py-4 font-medium sm:px-7"> </th>
                    <th className="px-5 py-4 font-medium">Platform Super Chat</th>
                    <th className="px-5 py-4 font-medium text-ink">ownStream</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[
                    ["Platform cut", "~30%", `${FEE_PERCENT} all-in, 95% to you`],
                    ["Payout", "Monthly, with thresholds", "Withdraw any time"],
                    ["Works on", "One platform", "Every platform at once"],
                    ["Moderation", "Basic", "Hinglish-aware + approve queue"],
                    ["Supporter data", "The platform's", "Yours"],
                  ].map(([k, a, b]) => (
                    <tr key={k}>
                      <td className="px-5 py-4 text-muted sm:px-7">{k}</td>
                      <td className="px-5 py-4 text-faint">{a}</td>
                      <td className="px-5 py-4 text-ink">
                        <span className="mr-2 text-ok">✓</span>
                        {b}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </GlowCard>
          </Reveal>
        </section>

        {/* ───────────── FAQ ───────────── */}
        <section id="faq" className="mx-auto grid max-w-7xl scroll-mt-24 gap-10 px-4 py-16 lg:grid-cols-[1fr_1.6fr]">
          <Reveal>
            <h2 className="display text-4xl sm:text-5xl">
              Frequently asked
              <br />
              <span className="display-dim">questions</span>
            </h2>
          </Reveal>
          <div className="space-y-3">
            {FAQ.map(([q, a], k) => (
              <Reveal key={q} delay={k * 60}>
                <GlowCard className="glass rounded-2xl">
                  <details className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] text-ink">
                      {q}
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line text-muted transition group-open:rotate-45">
                        +
                      </span>
                    </summary>
                    <p className="mt-3 leading-relaxed text-muted">{a}</p>
                  </details>
                </GlowCard>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ───────────── CTA ───────────── */}
        <section className="px-4 py-20 text-center sm:py-28">
          <Reveal>
            <h2 className="display mx-auto max-w-3xl text-4xl text-ink sm:text-6xl">
              Your next stream could keep <span className="text-brand">95%</span> of every tip.
            </h2>
            <p className="mx-auto mt-5 max-w-md text-lg text-muted">Set up in five minutes. No monthly fee.</p>
            <Link
              href="/login"
              className="group btn-sheen mt-9 inline-flex items-center gap-3 rounded-full border border-line-strong bg-white/[0.04] py-1.5 pr-1.5 pl-2 text-sm transition hover:bg-white/[0.08]"
            >
              <span className="rounded-full px-3 font-mono text-muted">
                ownstream.in/@<span className="text-ink">you</span>
              </span>
              <span className="flex items-center gap-2 rounded-full bg-ink py-1 pr-1 pl-4 font-semibold text-black">
                Claim it <ArrowBubble dark />
              </span>
            </Link>
          </Reveal>
        </section>
      </main>
      <Footer />
    </>
  );
}
