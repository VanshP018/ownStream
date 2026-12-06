// Secret overlay URLs: never indexed.
export const metadata: import("next").Metadata = { robots: { index: false, follow: false } };

/** Overlays are loaded as OBS Browser Sources: transparent background, no scrollbars. */
export default function OverlayLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style>{`html,body{background:transparent!important;overflow:hidden}`}</style>
      {children}
    </>
  );
}
