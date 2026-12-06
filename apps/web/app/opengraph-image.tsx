import { ImageResponse } from "next/og";
import { FEE_PERCENT, SITE_NAME, TAGLINE } from "@/lib/site";

export const alt = `${SITE_NAME}: ${TAGLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social share card (also used for Twitter/X via summary_large_image). */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "radial-gradient(60% 80% at 85% 0%, rgba(255,122,61,0.28), transparent 70%), #060606",
          color: "#f4f4f5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 36, fontWeight: 600 }}>
          <div style={{ width: 22, height: 22, borderRadius: 999, background: "#ff7a3d" }} />
          <div style={{ display: "flex" }}>
            <span style={{ color: "#8e8e98" }}>own</span>
            <span style={{ marginLeft: -7 }}>Stream</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 600, lineHeight: 1.05, letterSpacing: -2 }}>Super Chat,</div>
          <div style={{ fontSize: 76, fontWeight: 600, lineHeight: 1.05, letterSpacing: -2, color: "#8e8e98" }}>without the</div>
          <div style={{ fontSize: 76, fontWeight: 600, lineHeight: 1.05, letterSpacing: -2, color: "#ff7a3d" }}>30% cut.</div>
        </div>
        <div style={{ display: "flex", gap: 36, fontSize: 28, color: "#b4b4bc" }}>
          <span>UPI tips with a QR code</span>
          <span>·</span>
          <span>Live alerts on stream</span>
          <span>·</span>
          <span>{`Keep 95% (${FEE_PERCENT} all-in)`}</span>
        </div>
      </div>
    ),
    size,
  );
}
