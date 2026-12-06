/** Small line icons (24px grid, 1.6 stroke) used across the dashboard instead of emoji. */
type P = { className?: string };
const base = (className = "h-4 w-4") => ({
  className,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

export const IconWallet = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3" />
    <path d="M4 7.5V17a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H6.5A2.5 2.5 0 0 1 4 7.5Z" />
    <circle cx="16" cy="13.5" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);
export const IconShield = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M12 3.5 5 6v5.5c0 4.2 2.9 7.6 7 9 4.1-1.4 7-4.8 7-9V6l-7-2.5Z" />
    <path d="m9.2 12 2 2 3.8-4" />
  </svg>
);
export const IconBroadcast = ({ className }: P) => (
  <svg {...base(className)}>
    <rect x="3" y="5" width="18" height="12" rx="2.5" />
    <path d="M8 21h8M12 17v4" />
    <path d="m10.5 8.8 4 2.2-4 2.2Z" fill="currentColor" />
  </svg>
);
export const IconQr = ({ className }: P) => (
  <svg {...base(className)}>
    <rect x="4" y="4" width="6" height="6" rx="1.2" />
    <rect x="14" y="4" width="6" height="6" rx="1.2" />
    <rect x="4" y="14" width="6" height="6" rx="1.2" />
    <path d="M14 14h2.5v2.5M20 14v.01M14 20h.01M17 20h3v-3" />
  </svg>
);
export const IconList = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none" />
    <circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none" />
    <circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none" />
  </svg>
);
export const IconBell = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15Z" />
    <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
  </svg>
);
export const IconUser = ({ className }: P) => (
  <svg {...base(className)}>
    <circle cx="12" cy="8.5" r="3.5" />
    <path d="M5 20c1.2-3.5 3.8-5.2 7-5.2s5.8 1.7 7 5.2" />
  </svg>
);
export const IconReplay = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M4 12a8 8 0 1 0 2.4-5.7" />
    <path d="M4 4v4.5h4.5" />
  </svg>
);
export const IconExternal = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M14 5h5v5M19 5l-8 8" />
    <path d="M18 14v4a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 18V7.5A1.5 1.5 0 0 1 6.5 6H10" />
  </svg>
);
export const IconDownload = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />
  </svg>
);
export const IconHome = ({ className }: P) => (
  <svg {...base(className)}>
    <rect x="4" y="4" width="7" height="7" rx="1.6" />
    <rect x="13" y="4" width="7" height="4.5" rx="1.6" />
    <rect x="13" y="10.5" width="7" height="9.5" rx="1.6" />
    <rect x="4" y="13" width="7" height="7" rx="1.6" />
  </svg>
);
export const IconSettings = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="17" r="2" />
  </svg>
);
export const IconChannels = ({ className }: P) => (
  <svg {...base(className)}>
    <circle cx="6" cy="12" r="2.2" />
    <circle cx="18" cy="6" r="2.2" />
    <circle cx="18" cy="18" r="2.2" />
    <path d="m8 11 7.9-4M8 13l7.9 4" />
  </svg>
);
export const IconPlug = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M9 3.5v4M15 3.5v4M6.5 7.5h11v3a5.5 5.5 0 0 1-11 0Z" />
    <path d="M12 16v4.5" />
  </svg>
);
export const IconLogout = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M14 4.5H7A1.5 1.5 0 0 0 5.5 6v12A1.5 1.5 0 0 0 7 19.5h7" />
    <path d="M10.5 12H20M16.5 8.5 20 12l-3.5 3.5" />
  </svg>
);
export const IconMenu = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M4 7h16M4 12h16M4 17h10" />
  </svg>
);
export const IconClose = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
export const IconPlus = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const IconCheck = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);
