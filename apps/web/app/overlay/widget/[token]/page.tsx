"use client";

import QRCode from "qrcode";
import { use, useEffect, useState } from "react";
import { api } from "@/lib/api";

type Info = { handle: string; displayName: string; tipUrl: string };

/** "Scan to support" QR widget for an OBS Browser Source (suggested size 400×520). */
export default function WidgetOverlay({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [info, setInfo] = useState<Info | null>(null);
  const [qr, setQr] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    api<Info>("GET", `/api/overlay/${token}`).then(
      async (i) => {
        setInfo(i);
        setQr(await QRCode.toDataURL(`${i.tipUrl}?src=stream`, { margin: 1, width: 480, errorCorrectionLevel: "M" }));
      },
      () => setError(true),
    );
  }, [token]);

  if (error) return <div className="m-4 inline-block rounded bg-black/70 p-2 text-sm text-white">OwnStream: invalid widget URL</div>;
  if (!info || !qr) return null;

  const pretty = info.tipUrl.replace(/^https?:\/\//, "");
  return (
    <div className="inline-flex flex-col items-center gap-3 rounded-3xl bg-black/75 p-5 backdrop-blur">
      <p className="text-xl font-extrabold tracking-wide text-white">
        Scan to <span className="shine">send a message</span>
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={qr} alt={`QR code for ${pretty}`} className="h-[min(320px,60vh)] w-[min(320px,60vh)] rounded-xl bg-white p-2" />
      <p className="text-lg font-bold text-white">{pretty}</p>
    </div>
  );
}
