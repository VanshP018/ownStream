/**
 * Per-app setup guides for adding the ownStream overlays as a browser source, written docs-style:
 * short steps, exact settings in a table, problem → fix troubleshooting.
 */
export type GuideSetting = { label: string; value?: string; link?: "alerts" | "qr" };
export type GuideStep = { title: string; body: string; settings?: GuideSetting[]; note?: string };
export type Guide = {
  slug: string;
  name: string;
  /** Shorter label for the sidebar. */
  navLabel: string;
  short: string;
  /** Operating systems the app runs on. */
  platforms: string;
  /** What the app calls a browser source. */
  sourceName: string;
  steps: GuideStep[];
  troubleshooting: { problem: string; fix: string }[];
};

const PRIVATE = "Keep this URL private. Anyone who has it can see your alerts.";

export const GUIDES: Guide[] = [
  {
    slug: "obs",
    name: "OBS Studio",
    navLabel: "OBS Studio",
    short: "Free and the most popular. Windows, Mac and Linux.",
    platforms: "Windows · macOS · Linux",
    sourceName: "Browser source",
    steps: [
      {
        title: "Add a Browser source",
        body: "Select the scene you stream with. In the Sources panel, click +, choose Browser, name it “ownStream alerts” and click OK.",
      },
      {
        title: "Set up the alerts",
        body: "In the properties window that opens, enter these settings and click OK.",
        settings: [
          { label: "URL", link: "alerts" },
          { label: "Width", value: "1920" },
          { label: "Height", value: "1080" },
          { label: "Control audio via OBS", value: "On" },
        ],
        note: PRIVATE,
      },
      {
        title: "Add the QR widget",
        body: "Add a second Browser source named “ownStream QR” with these settings, then drag it into a corner of your scene.",
        settings: [
          { label: "URL", link: "qr" },
          { label: "Width", value: "400" },
          { label: "Height", value: "520" },
        ],
      },
      {
        title: "Move them to the top",
        body: "In the Sources list, drag both ownStream sources above your game and camera so alerts always appear in front.",
      },
    ],
    troubleshooting: [
      { problem: "No alert sound", fix: "Check that “Control audio via OBS” is on and the source isn't muted in the Audio Mixer." },
      { problem: "Alert is cut off", fix: "Right-click the source, then Transform → Fit to screen." },
      { problem: "Status stays “Not connected”", fix: "Open the source's properties and check the full URL was pasted." },
    ],
  },
  {
    slug: "streamlabs",
    name: "Streamlabs Desktop",
    navLabel: "Streamlabs",
    short: "Built on OBS, with a simpler editor.",
    platforms: "Windows · macOS",
    sourceName: "Browser Source",
    steps: [
      {
        title: "Add a Browser Source",
        body: "In the Editor, click + in the Sources panel. Choose Browser Source, name it “ownStream alerts” and add it.",
      },
      {
        title: "Set up the alerts",
        body: "Enter these settings in the source's properties and click Done.",
        settings: [
          { label: "URL", link: "alerts" },
          { label: "Width", value: "1920" },
          { label: "Height", value: "1080" },
        ],
        note: PRIVATE,
      },
      {
        title: "Add the QR widget",
        body: "Add another Browser Source named “ownStream QR” with these settings, then drag it into a corner.",
        settings: [
          { label: "URL", link: "qr" },
          { label: "Width", value: "400" },
          { label: "Height", value: "520" },
        ],
      },
      {
        title: "Move them to the top",
        body: "Drag both ownStream sources to the top of the Sources list so alerts show over your gameplay.",
      },
    ],
    troubleshooting: [
      { problem: "No alert sound", fix: "Check the source's volume in the Mixer panel." },
      { problem: "I already use Streamlabs alerts", fix: "Keep both. ownStream only shows tips made through your ownStream link." },
      { problem: "Status stays “Not connected”", fix: "Open the source's properties and check the full URL was pasted." },
    ],
  },
  {
    slug: "xsplit",
    name: "XSplit Broadcaster",
    navLabel: "XSplit",
    short: "Windows streaming app with built-in scene tools.",
    platforms: "Windows",
    sourceName: "Webpage source",
    steps: [
      {
        title: "Add a Webpage source",
        body: "Select the scene you stream with. Click Add Source in the bottom-left corner and choose Webpage.",
      },
      {
        title: "Set up the alerts",
        body: "Paste the URL when asked, then open the source's properties and enter these settings. Drag its corners to fill the screen.",
        settings: [
          { label: "URL", link: "alerts" },
          { label: "Resolution", value: "1920 × 1080" },
          { label: "Audio", value: "Enabled" },
        ],
        note: PRIVATE,
      },
      {
        title: "Add the QR widget",
        body: "Add another Webpage source with these settings and place it in a corner.",
        settings: [
          { label: "URL", link: "qr" },
          { label: "Resolution", value: "400 × 520" },
        ],
      },
      {
        title: "Move them to the top",
        body: "Move both ownStream sources to the top of the scene's source list so alerts appear in front.",
      },
    ],
    troubleshooting: [
      { problem: "No alert sound", fix: "Open the alerts source's properties and make sure its audio is enabled." },
      { problem: "Alerts appear behind the game", fix: "Move the ownStream sources above your game capture in the source list." },
      { problem: "Status stays “Not connected”", fix: "Check the full URL was pasted into the source." },
    ],
  },
  {
    slug: "meld",
    name: "Meld Studio",
    navLabel: "Meld Studio",
    short: "Modern, lightweight app with layers.",
    platforms: "Windows · macOS",
    sourceName: "Browser layer",
    steps: [
      {
        title: "Add a Browser layer",
        body: "In the Scenes panel, select the scene you stream with, add a new layer and choose Browser.",
      },
      {
        title: "Set up the alerts",
        body: "In the Inspector panel, enter these settings, then resize the layer to fill the canvas.",
        settings: [
          { label: "URL", link: "alerts" },
          { label: "Size", value: "1920 × 1080" },
          { label: "Add Audio Track", value: "On" },
        ],
        note: PRIVATE,
      },
      {
        title: "Add the QR widget",
        body: "Add another Browser layer with these settings and place it in a corner.",
        settings: [
          { label: "URL", link: "qr" },
          { label: "Size", value: "400 × 520" },
        ],
      },
      {
        title: "Move them to the top",
        body: "Keep both ownStream layers above your capture layers so alerts stay in front.",
      },
    ],
    troubleshooting: [
      { problem: "No alert sound", fix: "Turn on “Add Audio Track” for the alerts layer and check it in the Audio Mixer." },
      { problem: "Status stays “Not connected”", fix: "Check the full URL was pasted into the layer's URL field." },
    ],
  },
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);
