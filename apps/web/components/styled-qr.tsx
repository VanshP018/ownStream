"use client";

import QRCode from "qrcode";
import { forwardRef, useMemo } from "react";

/**
 * A real, scannable QR code in the ownStream style: rounded modules, rounded finder eyes and an
 * ember ₹ badge in the centre. Error correction H, so the badge doesn't stop it scanning.
 */
export const StyledQr = forwardRef<SVGSVGElement, { value: string; className?: string }>(function StyledQr(
  { value, className = "h-[84px] w-[84px]" },
  ref,
) {
  const { size, dots, eyes } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: "H" });
    const n = qr.modules.size;
    const at = (x: number, y: number) => qr.modules.data[y * n + x] === 1;
    const eyeOrigins = [
      [0, 0],
      [n - 7, 0],
      [0, n - 7],
    ] as const;
    const inEye = (x: number, y: number) => eyeOrigins.some(([ex, ey]) => x >= ex && x < ex + 7 && y >= ey && y < ey + 7);
    const badge = Math.ceil(n * 0.11); // half-width of the cleared centre, in modules
    const c = (n - 1) / 2;
    const inBadge = (x: number, y: number) => Math.abs(x - c) <= badge && Math.abs(y - c) <= badge;
    const d: [number, number][] = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (at(x, y) && !inEye(x, y) && !inBadge(x, y)) d.push([x, y]);
    return { size: n, dots: d, eyes: eyeOrigins };
  }, [value]);

  const q = 2; // quiet zone
  const box = size + q * 2;
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${box} ${box}`}
      className={`rounded-lg bg-white ${className}`}
      role="img"
      aria-label={`QR code for ${value}`}
    >
      <rect width={box} height={box} rx={1.2} fill="#fff" />
      <g transform={`translate(${q} ${q})`} fill="#0b0b0b">
        {dots.map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x + 0.08} y={y + 0.08} width={0.84} height={0.84} rx={0.3} />
        ))}
        {eyes.map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <rect x={x + 0.5} y={y + 0.5} width={6} height={6} rx={1.8} fill="none" stroke="#0b0b0b" strokeWidth={1} />
            <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.9} />
          </g>
        ))}
        <g transform={`translate(${size / 2} ${size / 2})`}>
          <rect x={-3.6} y={-3.6} width={7.2} height={7.2} rx={1.8} fill="#fff" />
          <rect x={-2.8} y={-2.8} width={5.6} height={5.6} rx={1.4} fill="#ffb4a2" />
          <text x={0} y={1.25} textAnchor="middle" fontSize={3.4} fontWeight={800} fill="#0b0b0b" fontFamily="system-ui, sans-serif">
            ₹
          </text>
        </g>
      </g>
    </svg>
  );
});

/** Renders a StyledQr <svg> element to a PNG download (for printing or adding as an OBS image source). */
export async function downloadQrPng(svg: SVGSVGElement, filename: string, px = 1024) {
  const xml = new XMLSerializer().serializeToString(svg);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, px, px);
  ctx.drawImage(img, 0, 0, px, px);
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = filename;
  a.click();
}
