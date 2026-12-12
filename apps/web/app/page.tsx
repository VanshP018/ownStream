import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Footer } from "@/components/footer";
import { SiteNav } from "@/components/site-nav";
import { PlatformStrip } from "@/components/home-blocks";
import { PayWheel } from "@/components/pay-wheel";
import { Faq } from "@/components/landing/faq";
import { StreamOrbit, StudioPoints } from "@/components/landing/stream-orbit";
import { FadeUp, GrowBar, LandingMotion, ScrollFillText, WordsIn } from "@/components/landing/motion";
import { ShaderBg } from "@/components/landing/shader-bg";
import { TipBelt } from "@/components/landing/tip-belt";
import { StickySteps } from "@/components/landing/sticky-steps";
import { SoundToggle } from "@/components/landing/sound-toggle";
import { DESCRIPTION, FAQ, jsonLd, PRICING_NOTE, PLATFORMS as PLATFORM_NAMES, SITE_NAME, SITE_URL, STREAMING_APPS, SUPPORT_EMAIL, TAGLINE } from "@/lib/site";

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
        "Tips paid straight into the creator's own Razorpay account",
      ],
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "INR",
        description: `${PRICING_NOTE}. No cut of tips: fans pay into the creator's own Razorpay account.`,
      },
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ],
};


/** Glass pill used as a section label (like a product-site "eyebrow"). */
function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <span className="card-site inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] text-muted">
      <span className="h-1.5 w-1.5 rounded-full bg-[linear-gradient(135deg,#feeae1,#c0cef2)] shadow-[0_0_8px_rgb(254_234_225/0.7)]" />
      {children}
    </span>
  );
}

/** Section heading: eyebrow, then a light, tightly tracked title with a silver sheen. */
function Title({ eyebrow, children, sub, center = false }: { eyebrow: string; children: ReactNode; sub?: string; center?: boolean }) {
  return (
    <FadeUp className={center ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="title-sheen mt-6 text-[2.4rem] leading-[1.04] font-light tracking-[-0.035em] text-balance sm:text-6xl">{children}</h2>
      {sub && <p className={`mt-5 text-lg leading-relaxed text-pretty text-muted ${center ? "mx-auto max-w-xl" : "max-w-xl"}`}>{sub}</p>}
    </FadeUp>
  );
}

export default function Home() {
  return (
    <div className="theme-site min-h-dvh">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(STRUCTURED_DATA) }} />
      <div aria-hidden className="site-grain" />
      <LandingMotion>
        <SiteNav />
        <main className="overflow-x-clip">
          {/* ───────────── Hero ───────────── */}
          <section className="relative isolate px-4 pt-12 sm:px-6 sm:pt-16">
            <div
              aria-hidden
              className="absolute inset-x-0 -z-10"
              style={{ top: "-4rem", height: "980px", maskImage: "linear-gradient(180deg, #000 55%, transparent)", WebkitMaskImage: "linear-gradient(180deg, #000 55%, transparent)" }}
            >
              <ShaderBg intensity={0.75} />
            </div>
            <div className="mx-auto max-w-5xl text-center">
              <FadeUp y={12}>
                <span className="card-site inline-flex items-center gap-2 rounded-full py-1.5 pr-3.5 pl-1.5 text-[13px] text-muted">
                  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 rounded-full" role="img" aria-label="Y Combinator">
                    <rect width="24" height="24" fill="#FB651E" />
                    <path d="M7 5.5h2.6L12 10.3l2.4-4.8H17l-3.8 7v6H10.8v-6z" fill="#fff" />
                  </svg>
                  <span>
                    Not backed by <span className="text-ink">Y Combinator</span>
                    <span className="text-[#ff7676]"> (yet)</span>
                  </span>
                </span>
              </FadeUp>
              <h1 className="mt-8 text-[3.1rem] leading-[0.98] font-normal tracking-[-0.045em] sm:text-7xl lg:text-[6.5rem]">
                <WordsIn
                  delay={0.1}
                  wordClassName="title-sheen"
                  words={[
                    "Get",
                    "tipped",
                    "live.",
                    "\n",
                    <span key="m" className="[-webkit-text-fill-color:#6b6b70]">Minus</span>,
                    <span key="t" className="[-webkit-text-fill-color:#6b6b70]">the</span>,
                    <span key="c" className="relative inline-block whitespace-nowrap [-webkit-text-fill-color:#f5f5f5]">
                      30% cut
                      {/* Hand-drawn strike, drawn in coral once the headline has landed */}
                      <svg className="scribble" viewBox="0 0 200 24" preserveAspectRatio="none" fill="none" aria-hidden>
                        <path
                          d="M3 15c22-5 47-8 74-7 30 1 52 6 80 3 14-1.5 26-4 40-6.5M14 19c40-5 88-7 130-4 20 1.4 34 .8 50-2"
                          pathLength="1"
                          stroke="#ff7676"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                          style={{ animationDelay: "1.35s", filter: "drop-shadow(0 0 8px rgb(255 118 118 / 0.6))" }}
                        />
                      </svg>
                    </span>,
                  ]}
                />
              </h1>
              <FadeUp delay={0.7}>
                <p className="mx-auto mt-8 max-w-xl text-lg leading-relaxed text-pretty text-muted sm:text-xl">
                  Viewers scan the QR on your stream and pay with any UPI app. A second later their name and message are live
                  on stream, and the money lands in <span className="text-ink">your own Razorpay account</span>. We take 0%.
                </p>
              </FadeUp>
              <FadeUp delay={0.85} className="mt-10 flex flex-wrap items-center justify-center gap-3">
                <Link href="/login" className="btn-grad rounded-full px-7 py-3.5 text-[15px] font-medium">
                  Claim your link
                </Link>
                <Link href="#how" className="btn-ghost group inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-[15px]">
                  See how it works
                  <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
                </Link>
              </FadeUp>
              {/* Trust line: who actually moves the money */}
              <FadeUp delay={1} className="mt-6 flex items-center justify-center gap-2 text-[13px] text-faint">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#3ecf8e]" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="M12 3 5 6v5.5c0 4.2 2.9 8 7 9.5 4.1-1.5 7-5.3 7-9.5V6z" strokeLinejoin="round" />
                  <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Paid into your own Razorpay account
                <span aria-hidden className="text-white/20">·</span>
                we never hold your money
              </FadeUp>
            </div>

            <FadeUp delay={1} y={40}>
              <PayWheel />
            </FadeUp>
          </section>

          {/* ───────────── Works with: platform belt ───────────── */}
          <section aria-label="Works with every major streaming platform" style={{ paddingTop: "clamp(5rem, 10vw, 9rem)", paddingBottom: "clamp(1rem, 2vw, 2rem)" }}>
            <FadeUp>
              <PlatformStrip />
            </FadeUp>
          </section>

          {/* ───────────── Scroll-read statement ───────────── */}
          <section className="mx-auto max-w-5xl px-4 py-28 sm:px-6 sm:py-40">
            <ScrollFillText
              className="text-[2rem] leading-[1.15] font-light tracking-[-0.03em] text-ink sm:text-5xl lg:text-[3.6rem]"
              text="Platform Super Chat takes up to 30% of every tip. ownStream takes 0%. Fans pay into your own Razorpay account, and every rupee after the gateway charge is yours."
            />
          </section>

          {/* ───────────── Tips belt ───────────── */}
          <section className="pb-28 sm:pb-40">
            <div className="mb-14 px-4 sm:px-6">
              <Title eyebrow="Live on stream" center sub="Every tip pops up with the supporter's name, message and a sticker or GIF.">
                Tipped from every corner of the chat
              </Title>
            </div>
            <TipBelt />
          </section>

          {/* ───────────── Pricing: the number ───────────── */}
          <section id="pricing" className="relative scroll-mt-20 px-4 pb-28 sm:px-6 sm:pb-40">
            <div className="mx-auto grid max-w-6xl items-center gap-16 lg:grid-cols-[1.1fr_1fr]">
              <FadeUp>
                <Eyebrow>Pricing</Eyebrow>
                <p className="mt-4 text-[7rem] leading-[0.9] font-light tracking-[-0.07em] sm:text-[11rem] lg:text-[13rem]">
                  <span className="title-sheen inline-block pr-[0.1em]">0%</span>
                </p>
                <p className="mt-6 max-w-md text-2xl font-normal tracking-tight text-ink">
                  ownStream&apos;s cut of your tips. {PRICING_NOTE}.
                </p>
                <p className="mt-4 text-muted">
                  Fans pay into your own Razorpay account. The only deduction is Razorpay&apos;s standard gateway charge. No setup fee, no
                  payout threshold.
                </p>
                <Link href="/login" className="btn-grad mt-10 inline-flex rounded-full px-7 py-3.5 text-[15px] font-medium">
                  Get started free
                </Link>
              </FadeUp>

              <div className="space-y-10">
                {[
                  { name: "ownStream", value: 100, bar: "bg-[linear-gradient(90deg,#feeae1,#ffb4a2,#c0cef2)] shadow-[0_0_20px_rgb(254_234_225/0.35)]", strong: true },
                  { name: "Platform Super Chat", value: 70, bar: "bg-white/20" },
                ].map((r, i) => (
                  <FadeUp key={r.name} delay={i * 0.15}>
                    <div className="mb-3 flex items-baseline justify-between">
                      <span className={`text-lg ${r.strong ? "text-ink" : "text-muted"}`}>{r.name}</span>
                      <span className={`text-lg tabular-nums ${r.strong ? "text-ink" : "text-muted"}`}>
                        {r.strong ? "takes 0%" : `takes up to ${100 - r.value}%`}
                      </span>
                    </div>
                    <GrowBar value={r.value} className={r.bar} delay={0.2 + i * 0.2} />
                  </FadeUp>
                ))}
                <FadeUp delay={0.3}>
                  <dl className="grid grid-cols-2 gap-x-8 gap-y-6 pt-4">
                    {[
                      ["Your money", "Never held by us"],
                      ["Platforms", "All at once"],
                      ["Moderation", "Hinglish-aware"],
                      ["Supporter data", "Yours"],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-sm text-faint">{k}</dt>
                        <dd className="mt-1 text-lg text-ink">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </FadeUp>
              </div>
            </div>
          </section>

          {/* ───────────── How it works (pinned, with loading line) ───────────── */}
          <section id="how" className="scroll-mt-0 px-4 py-24 sm:px-6 lg:py-0">
            <div className="mx-auto max-w-6xl">
              <div className="lg:pt-32">
                <Title eyebrow="How it works" center>
                  Live in five minutes
                </Title>
              </div>
              <StickySteps />
            </div>
          </section>

          {/* ───────────── Features (orbit) ───────────── */}
          <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-20 pb-28 sm:px-6 sm:pb-40 lg:pt-12">
            <div className="mb-14">
              <Title eyebrow="Features" sub="No platform lock-in, no payout thresholds, and nothing that gets in the way of your stream.">
                Everything you need. <span className="[-webkit-text-fill-color:#6b6b70]">Nothing you don&apos;t.</span>
              </Title>
            </div>
            <StreamOrbit />
            <StudioPoints />
          </section>

          {/* ───────────── FAQ ───────────── */}
          <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 pb-28 sm:px-6 sm:pb-40">
            <div className="mb-12">
              <Title eyebrow="FAQ" center>
                Before you ask
              </Title>
            </div>
            <FadeUp>
              <Faq items={FAQ} />
            </FadeUp>
          </section>

          {/* ───────────── CTA ───────────── */}
          <section className="relative isolate overflow-hidden px-4 py-32 text-center sm:px-6 sm:py-44">
            <div
              aria-hidden
              className="absolute inset-0 -z-10"
              style={{ maskImage: "linear-gradient(180deg, transparent, #000 30%, #000 70%, transparent)", WebkitMaskImage: "linear-gradient(180deg, transparent, #000 30%, #000 70%, transparent)" }}
            >
              <ShaderBg intensity={0.6} flipped />
            </div>
            <FadeUp>
              <h2 className="title-sheen mx-auto max-w-4xl text-[2.6rem] leading-[1.02] font-light tracking-[-0.04em] text-balance sm:text-7xl">
                Your next stream could keep every tip
              </h2>
              <p className="mx-auto mt-6 max-w-md text-lg text-muted">Set up in five minutes. {PRICING_NOTE}.</p>
              <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
                <Link href="/login" className="btn-grad rounded-full px-7 py-3.5 text-[15px] font-medium">
                  Claim ownstream.in/@you
                </Link>
                <Link href="#faq" className="btn-ghost rounded-full px-6 py-3.5 text-[15px]">
                  Read the FAQ
                </Link>
              </div>
            </FadeUp>
          </section>
        </main>
        <SoundToggle />
        <Footer />
      </LandingMotion>
    </div>
  );
}
