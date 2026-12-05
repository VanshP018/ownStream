import Link from "next/link";
import { Footer } from "@/components/footer";

export default function Home() {
  return (
    <>
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center gap-8 px-6 py-16">
      <p className="text-sm font-semibold tracking-widest text-brand uppercase">OwnStream</p>
      <h1 className="text-4xl leading-tight font-bold sm:text-6xl">
        Super Chat,
        <br />
        <span className="shine">without the 30% cut.</span>
      </h1>
      <p className="max-w-xl text-lg text-muted">
        Put a QR code on your stream. Viewers scan, pay with UPI, and their message pops up on screen, verified and
        moderated. Money settles straight to your bank.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/login" className="rounded-xl bg-brand px-5 py-3 font-semibold text-white hover:brightness-110">
          Start as a creator
        </Link>
        <Link href="/dashboard" className="rounded-xl border border-line bg-panel-2 px-5 py-3 font-semibold hover:bg-line">
          Dashboard
        </Link>
      </div>
      <ul className="grid gap-3 text-sm text-muted sm:grid-cols-3">
        <li className="rounded-xl border border-line bg-panel p-4">📱 Works on YouTube, Twitch, Instagram Live, Kick, at once</li>
        <li className="rounded-xl border border-line bg-panel p-4">🛡️ Hinglish-aware moderation + approve queue</li>
        <li className="rounded-xl border border-line bg-panel p-4">🎥 OBS / Streamlabs browser-source overlays</li>
      </ul>
    </main>
    <Footer />
    </>
  );
}
