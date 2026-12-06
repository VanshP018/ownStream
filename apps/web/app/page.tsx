import Link from "next/link";
import { Footer } from "@/components/footer";
import { GlowCard } from "@/components/glow-card";
import { Reveal } from "@/components/effects";
import { SiteNav } from "@/components/site-nav";
import { StepsTimeline } from "@/components/steps-timeline";
import { StreamDemo } from "@/components/stream-demo";
import { ArrowBubble } from "@/components/ui";

const PLATFORMS = ["YouTube Live", "Twitch", "Instagram Live", "Kick", "Facebook Live", "Loco", "Rooter", "Discord Stage", "IRL streams"];

const FEATURES = [
  ["One simple charge", "5% covers payment gateway and platform charges. Nothing else."],
  ["Paid out in two days", "Straight to your bank via Razorpay Route. We never hold your money."],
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
      <SiteNav />
      <main className="overflow-x-clip">
        {/* ───────────── Hero ───────────── */}
        <section className="px-3 pt-2 sm:px-4">
          <div className="glass grain relative mx-auto max-w-7xl overflow-hidden rounded-[var(--radius-panel)]">
            <div
              className="aurora opacity-60"
              style={{
                background:
                  "radial-gradient(35% 45% at 15% 20%, rgb(255 255 255 / 0.10), transparent 70%), radial-gradient(30% 40% at 85% 10%, rgb(255 122 61 / 0.16), transparent 70%)",
              }}
            />
            <div className="relative grid items-center gap-14 px-6 pt-16 pb-20 sm:px-12 lg:grid-cols-[1fr_1.1fr] lg:pt-24 lg:pb-28">
              <div className="text-center lg:text-left">
                <Reveal>
                  <span className="eyebrow">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand" /> UPI-first · Built for Indian creators
                  </span>
                </Reveal>
                <Reveal delay={80}>
                  <h1 className="display mt-6 text-5xl sm:text-6xl xl:text-7xl">
                    <span className="text-gradient">Super Chat,</span>
                    <br />
                    <span className="display-dim">without the </span>
                    <span className="ember-text font-normal">30% cut.</span>
                  </h1>
                </Reveal>
                <Reveal delay={160}>
                  <p className="mx-auto mt-6 max-w-lg text-lg leading-relaxed text-muted lg:mx-0">
                    Put one QR code on your stream. Viewers scan, pay with UPI, and their message pops up live:
                    verified, moderated, and paid straight to your bank.
                  </p>
                </Reveal>
                <Reveal delay={240} className="mt-9 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
                  <Link
                    href="/login"
                    className="group btn-sheen inline-flex items-center gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-5 text-sm font-medium text-black transition hover:bg-white"
                  >
                    Claim your link <ArrowBubble dark />
                  </Link>
                  <Link
                    href="#how"
                    className="rounded-full border border-line-strong bg-white/[0.03] px-5 py-2.5 text-sm text-ink transition hover:bg-white/[0.07]"
                  >
                    See how it works
                  </Link>
                </Reveal>
                <Reveal delay={320} className="mt-10 flex flex-wrap justify-center gap-x-8 gap-y-3 font-mono text-xs text-faint lg:justify-start">
                  <span>sub-second alerts</span>
                  <span>signature-verified payments</span>
                  <span>settled to your bank</span>
                </Reveal>
              </div>
              {/* The live-stream + Super Chat demo is desktop/tablet only; phones get the headline and CTAs. */}
              <Reveal delay={200} className="hidden md:block">
                <StreamDemo />
              </Reveal>
            </div>
          </div>
        </section>

        {/* ───────────── Platforms marquee ───────────── */}
        <section className="mx-auto max-w-7xl px-4 py-14">
          <p className="mb-6 text-center text-sm text-faint">One QR works everywhere you go live, at the same time</p>
          <div className="mask-fade-x overflow-hidden">
            <div className="marquee gap-3">
              {[...PLATFORMS, ...PLATFORMS].map((p, k) => (
                <span key={k} className="mr-3 shrink-0 rounded-full border border-line bg-white/[0.02] px-5 py-2 text-sm text-muted">
                  {p}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ───────────── Features ───────────── */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:py-28">
          <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
            <Reveal className="lg:sticky lg:top-28 lg:self-start">
              <span className="eyebrow">Why creators switch</span>
              <h2 className="display mt-5 text-4xl sm:text-5xl">
                <span className="text-gradient">Your audience. </span>
                <span className="display-dim">Your money.</span>
              </h2>
              <div className="mt-10 flex items-baseline gap-4">
                <span className="display text-7xl text-ink sm:text-8xl">95%</span>
                <span className="max-w-[15rem] text-sm leading-snug text-muted">of every tip reaches you. Platform Super Chat keeps about 30%.</span>
              </div>
            </Reveal>

            <dl className="border-t border-line">
              {FEATURES.map(([title, body], k) => (
                <Reveal key={title} delay={k * 50} className="grid gap-1.5 border-b border-line py-6 sm:grid-cols-[13rem_1fr] sm:gap-8">
                  <dt className="text-[15px] font-medium tracking-tight text-ink">{title}</dt>
                  <dd className="text-[15px] leading-relaxed text-muted">{body}</dd>
                </Reveal>
              ))}
            </dl>
          </div>
        </section>

        {/* ───────────── How it works ───────────── */}
        <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:py-28">
          <Reveal className="mb-14 max-w-2xl">
            <span className="eyebrow">How it works</span>
            <h2 className="display mt-5 text-4xl sm:text-5xl">
              <span className="text-gradient">Live in three steps</span>
            </h2>
          </Reveal>
          <StepsTimeline steps={STEPS} />
        </section>

        {/* ───────────── Comparison ───────────── */}
        <section id="compare" className="mx-auto max-w-5xl scroll-mt-24 px-4 py-16">
          <Reveal className="mb-10 text-center">
            <span className="eyebrow">Compare</span>
            <h2 className="display mt-5 text-4xl sm:text-5xl">
              <span className="text-gradient">Built for creators, </span>
              <span className="display-dim">not platforms</span>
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
                    ["Platform cut", "~30%", "5% all-in, 95% to you"],
                    ["Payout", "Monthly, with thresholds", "T+2 to your bank"],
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
              <span className="text-gradient">Frequently asked</span>
              <br />
              <span className="display-dim">questions</span>
            </h2>
          </Reveal>
          <div className="space-y-3">
            {[
              ["Is this allowed on YouTube and Twitch?", "Third-party tip links are widely used by streamers. You share your own link or QR code. Check each platform's current policies for your channel."],
              ["Who holds the money?", "Nobody in between. Payments go through Razorpay, a licensed payment aggregator, and your share is settled straight to your bank account."],
              ["What if a viewer sends something abusive?", "Our filter masks profanity and strips links and phone numbers. Flagged messages are held until you approve them, and a panic pause clears the screen."],
              ["Can someone fake a tip with a screenshot?", "No. Alerts fire only after the payment gateway's cryptographically signed confirmation reaches our server."],
              ["Which streaming software works?", "Anything with a Browser Source: OBS Studio, Streamlabs, XSplit, vMix, Meld and more."],
            ].map(([q, a], k) => (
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
        <section className="px-3 py-16 sm:px-4">
          <Reveal>
            <GlowCard className="glass grain relative mx-auto max-w-7xl overflow-hidden rounded-[var(--radius-panel)] px-6 py-20 text-center sm:py-28">
              <div
                className="aurora opacity-80"
                style={{ background: "radial-gradient(40% 60% at 50% 100%, rgb(255 122 61 / 0.28), transparent 70%)" }}
              />
              <div className="relative">
                <h2 className="display text-4xl sm:text-6xl">
                  <span className="text-gradient">Your next stream </span>
                  <br className="hidden sm:block" />
                  <span className="display-dim">could keep the whole tip.</span>
                </h2>
                <p className="mx-auto mt-5 max-w-md text-muted">Set up in five minutes. No monthly fee to start.</p>
                <Link
                  href="/login"
                  className="group btn-sheen mt-9 inline-flex items-center gap-3 rounded-full border border-line-strong bg-white/[0.05] py-1.5 pr-1.5 pl-2 text-sm transition hover:bg-white/[0.09]"
                >
                  <span className="rounded-full px-3 font-mono text-muted">ownstream.in/@<span className="text-ink">you</span></span>
                  <span className="flex items-center gap-2 rounded-full bg-ink py-1 pr-1 pl-4 font-medium text-black">
                    Claim it <ArrowBubble dark />
                  </span>
                </Link>
              </div>
            </GlowCard>
          </Reveal>
        </section>
      </main>
      <Footer />
    </>
  );
}
