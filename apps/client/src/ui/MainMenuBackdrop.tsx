import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { playHoverSfx, playSfxCue } from "../audio/soundEngine.js";

export type IgwNavSection = "play" | "index" | "settings" | "tutorial";

export interface SvgIconProps {
  className?: string;
}

export function GrailSwordIcon({ className = "h-5 w-5" }: SvgIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M19.5 4.5L14.2 5.4L6.8 12.8L11.2 17.2L18.6 9.8L19.5 4.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M5.5 11.5L12.5 18.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M7.5 16.5L4.5 19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="4.2" cy="19.8" r="1.1" fill="currentColor" />
    </svg>
  );
}

export function CompendiumBookIcon({ className = "h-5 w-5" }: SvgIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 4.5C5 3.67 5.67 3 6.5 3H18.5C19.05 3 19.5 3.45 19.5 4V19.5C19.5 20.05 19.05 20.5 18.5 20.5H6.5C5.67 20.5 5 19.83 5 19V4.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M8.5 3V20.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M11.5 8H16.2M11.5 11.5H15.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M13.8 14.2L14.7 15.8L13.8 17.4L12.9 15.8L13.8 14.2Z" fill="currentColor" />
    </svg>
  );
}

export function TutorialCapIcon({ className = "h-5 w-5" }: SvgIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 4L2.5 9L12 14L21.5 9L12 4Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M6.5 11.4V16.2C6.5 17.6 9 19 12 19C15 19 17.5 17.6 17.5 16.2V11.4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M20 10V15.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="20" cy="16.4" r="1" fill="currentColor" />
    </svg>
  );
}

export function SettingsGearIcon({ className = "h-5 w-5" }: SvgIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="3.1" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M12 2.8V5.1M12 18.9V21.2M4.8 6.8L6.8 8M17.2 16L19.2 17.2M2.8 12H5.1M18.9 12H21.2M4.8 17.2L6.8 16M17.2 8L19.2 6.8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="6.8" stroke="currentColor" strokeWidth="1.3" strokeDasharray="3.2 2.4" />
    </svg>
  );
}

export function CreateRoomIcon({ className = "h-6 w-6" }: SvgIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 3L19.5 7.3V16.7L12 21L4.5 16.7V7.3L12 3Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 8.2V15.8M8.2 12H15.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function JoinLinkIcon({ className = "h-6 w-6" }: SvgIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M10.2 13.8L13.8 10.2M9.5 16.8L7.8 18.5C6.2 20.1 3.7 20.1 2.2 18.5C0.6 17 0.6 14.5 2.2 12.9L4.7 10.4C6.3 8.8 8.8 8.8 10.4 10.4"
        transform="translate(2 -1)"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M11.6 11.6C13.2 13.2 15.7 13.2 17.3 11.6L19.8 9.1C21.4 7.5 21.4 5 19.8 3.5C18.2 1.9 15.7 1.9 14.2 3.5L12.5 5.2"
        transform="translate(0 2)"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ReconnectArrowsIcon({ className = "h-6 w-6" }: SvgIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M19.2 9.2A7.6 7.6 0 0 0 6.2 6.8L4.5 8.5M4.5 4.6V8.5H8.4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4.8 14.8A7.6 7.6 0 0 0 17.8 17.2L19.5 15.5M19.5 19.4V15.5H15.6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function GrailCupIcon({ className = "h-6 w-6" }: SvgIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M7 4H17V9.5C17 12.26 14.76 14.5 12 14.5C9.24 14.5 7 12.26 7 9.5V4Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M7 5.5H4.5C4.5 8.2 5.4 9.8 7 10.2M17 5.5H19.5C19.5 8.2 18.6 9.8 17 10.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path d="M12 14.5V19M8.5 19.5H15.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M12 6.8L13.1 8.8L12 10.8L10.9 8.8L12 6.8Z" fill="currentColor" opacity="0.85" />
    </svg>
  );
}

export function HexMagicCircleSvg({ className = "h-full w-full" }: SvgIconProps) {
  return (
    <svg viewBox="0 0 400 400" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="igwCircleGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(225, 29, 72, 0.12)" />
          <stop offset="65%" stopColor="rgba(212, 175, 106, 0.08)" />
          <stop offset="100%" stopColor="rgba(212, 175, 106, 0)" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="200" r="190" fill="url(#igwCircleGlow)" />
      <circle cx="200" cy="200" r="184" stroke="rgba(212, 175, 106, 0.34)" strokeWidth="1.2" />
      <circle
        cx="200"
        cy="200"
        r="172"
        stroke="rgba(244, 63, 94, 0.36)"
        strokeWidth="1.2"
        strokeDasharray="6 8"
      />
      <circle cx="200" cy="200" r="154" stroke="rgba(212, 175, 106, 0.28)" strokeWidth="1" />
      <polygon
        points="200,32 345,116 345,284 200,368 55,284 55,116"
        stroke="rgba(212, 175, 106, 0.3)"
        strokeWidth="1.1"
      />
      <polygon
        points="200,48 332,276 68,276"
        stroke="rgba(225, 29, 72, 0.32)"
        strokeWidth="1.1"
      />
      <polygon
        points="200,352 68,124 332,124"
        stroke="rgba(212, 175, 106, 0.3)"
        strokeWidth="1.1"
      />
      <circle cx="200" cy="200" r="88" stroke="rgba(212, 175, 106, 0.28)" strokeWidth="1" />
      <circle
        cx="200"
        cy="200"
        r="74"
        stroke="rgba(251, 113, 133, 0.25)"
        strokeWidth="1"
        strokeDasharray="3 5"
      />
      <path
        d="M200 10V36M200 364V390M10 200H36M364 200H390"
        stroke="rgba(245, 196, 104, 0.45)"
        strokeWidth="1.4"
      />
    </svg>
  );
}

export function IgwTitleLogo({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <div className="flex items-center gap-3 select-none">
        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#d4af6a]/60 bg-[#0d1122]/90 shadow-[0_0_18px_rgba(212,175,106,0.28)]">
          <svg viewBox="0 0 36 36" fill="none" className="h-6 w-6 text-[#f5d27a]" aria-hidden="true">
            <circle cx="18" cy="18" r="14" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
            <path d="M18 5V31M9 14H27" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M18 10L21.5 14L18 18L14.5 14L18 10Z" fill="#e11d48" stroke="currentColor" strokeWidth="1" />
          </svg>
        </div>
        <div className="leading-tight">
          <div className="font-fate-serif text-sm font-bold tracking-[0.16em] text-[#f5dfa3] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
            INFINITE GRAIL WAR
          </div>
          <div className="text-[9px] font-semibold tracking-[0.26em] text-[#d4af6a]/85 uppercase">
            THE GRAIL FILLS AGAIN
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center text-center select-none">
      <div className="relative mb-3 flex h-16 w-16 items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-radial from-rose-600/35 via-amber-500/15 to-transparent blur-md" />
        <svg viewBox="0 0 64 64" fill="none" className="relative h-16 w-16 drop-shadow-[0_0_16px_rgba(245,196,104,0.45)]" aria-hidden="true">
          <circle cx="32" cy="32" r="27" stroke="rgba(245, 196, 104, 0.55)" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="22" stroke="rgba(225, 29, 72, 0.55)" strokeWidth="1" strokeDasharray="3 4" />
          <path d="M32 7V57M15 24H49" stroke="#f6d77d" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M23 16L41 32M41 16L23 32" stroke="rgba(245, 196, 104, 0.45)" strokeWidth="1.1" strokeLinecap="round" />
          <path d="M32 18L37 24L32 30L27 24L32 18Z" fill="#e11d48" stroke="#fde68a" strokeWidth="1.3" />
          <circle cx="32" cy="24" r="1.8" fill="#fef3c7" />
        </svg>
      </div>
      <h1 className="font-fate-serif bg-gradient-to-b from-[#fff5cf] via-[#f0cb75] to-[#b9832c] bg-clip-text text-3xl font-bold tracking-[0.18em] text-transparent drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)] sm:text-5xl">
        INFINITE GRAIL WAR
      </h1>
      <div className="mt-2 flex items-center gap-3">
        <span className="h-[1px] w-10 bg-gradient-to-r from-transparent to-[#d4af6a]/80 sm:w-16" />
        <p className="font-fate-serif text-[11px] font-semibold tracking-[0.34em] text-[#e7d4a5] uppercase sm:text-xs">
          THE GRAIL FILLS AGAIN
        </p>
        <span className="h-[1px] w-10 bg-gradient-to-l from-transparent to-[#d4af6a]/80 sm:w-16" />
      </div>
    </div>
  );
}

export function IgwOrnateFrame({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`igw-ornate-frame rounded-xl ${className}`}>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1.5 -left-1.5 h-3 w-3 rotate-45 border border-[#f6d77d]/80 bg-[#0b0e1d] shadow-[0_0_8px_rgba(246,215,125,0.45)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1.5 -right-1.5 h-3 w-3 rotate-45 border border-[#f6d77d]/80 bg-[#0b0e1d] shadow-[0_0_8px_rgba(246,215,125,0.45)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1.5 -left-1.5 h-3 w-3 rotate-45 border border-[#f6d77d]/80 bg-[#0b0e1d] shadow-[0_0_8px_rgba(246,215,125,0.45)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-1.5 -bottom-1.5 h-3 w-3 rotate-45 border border-[#f6d77d]/80 bg-[#0b0e1d] shadow-[0_0_8px_rgba(246,215,125,0.45)]"
      />
      {children}
    </div>
  );
}

export function IgwLaurelTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex flex-col items-center text-center">
      <div className="flex items-center justify-center gap-3 sm:gap-4">
        <svg viewBox="0 0 36 28" fill="none" className="h-6 w-8 text-[#d4af6a]/90" aria-hidden="true">
          <path
            d="M28 24C18 22 10 15 8 5M14 20C11 17 10 14 10 11M19 22C16 19 15 17 15 14M24 23C21 21 20 19 20 17"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <ellipse cx="8" cy="5" rx="2.2" ry="3.4" transform="rotate(-24 8 5)" fill="currentColor" opacity="0.75" />
          <ellipse cx="11" cy="11" rx="2" ry="3" transform="rotate(-14 11 11)" fill="currentColor" opacity="0.75" />
          <ellipse cx="16" cy="15.5" rx="2" ry="3" transform="rotate(-4 16 15.5)" fill="currentColor" opacity="0.75" />
        </svg>

        <h2 className="font-fate-serif text-xl font-bold tracking-[0.16em] text-[#f6dfa4] uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)] sm:text-2xl">
          {title}
        </h2>

        <svg viewBox="0 0 36 28" fill="none" className="h-6 w-8 -scale-x-100 text-[#d4af6a]/90" aria-hidden="true">
          <path
            d="M28 24C18 22 10 15 8 5M14 20C11 17 10 14 10 11M19 22C16 19 15 17 15 14M24 23C21 21 20 19 20 17"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <ellipse cx="8" cy="5" rx="2.2" ry="3.4" transform="rotate(-24 8 5)" fill="currentColor" opacity="0.75" />
          <ellipse cx="11" cy="11" rx="2" ry="3" transform="rotate(-14 11 11)" fill="currentColor" opacity="0.75" />
          <ellipse cx="16" cy="15.5" rx="2" ry="3" transform="rotate(-4 16 15.5)" fill="currentColor" opacity="0.75" />
        </svg>
      </div>

      {subtitle && (
        <p className="mt-1 text-xs tracking-[0.14em] text-[#cbbf9f]/85 uppercase">{subtitle}</p>
      )}

      <div className="mt-3 flex w-full max-w-xs items-center justify-center gap-2">
        <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-[#d4af6a]/70" />
        <span className="h-2 w-2 rotate-45 border border-[#fde68a]/85 bg-rose-700/80 shadow-[0_0_8px_rgba(245,196,104,0.5)]" />
        <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-[#d4af6a]/70" />
      </div>
    </div>
  );
}

export function IgwBackButton({
  onClick,
  label = "BACK",
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onMouseEnter={() => playHoverSfx()}
      onClick={() => {
        playSfxCue("ui_click");
        onClick();
      }}
      className="font-fate-serif inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#d4af6a]/45 bg-[#0b0f20]/85 px-4 py-1.5 text-xs font-semibold tracking-[0.16em] text-[#edd8a3] uppercase shadow-[0_6px_18px_rgba(0,0,0,0.65)] transition hover:border-[#f6d77d]/85 hover:bg-[#161c36]/90 hover:text-[#fff3cc] active:scale-95"
    >
      <span aria-hidden="true" className="text-[#f6d77d]">
        &lt;
      </span>
      <span>{label}</span>
    </button>
  );
}

const TOP_NAV_ITEMS: Array<{
  id: IgwNavSection;
  label: string;
  Icon: ({ className }: SvgIconProps) => ReactNode;
}> = [
  { id: "play", label: "PLAY", Icon: GrailSwordIcon },
  { id: "index", label: "INDEX", Icon: CompendiumBookIcon },
  { id: "settings", label: "SETTINGS", Icon: SettingsGearIcon },
  { id: "tutorial", label: "TUTORIAL", Icon: TutorialCapIcon },
];

export function IgwTopNavBar({
  activeSection,
  onSelectSection,
  onGoHome,
}: {
  activeSection: IgwNavSection;
  onSelectSection: (section: IgwNavSection) => void;
  onGoHome: () => void;
}) {
  return (
    <header className="relative z-20 border-b border-[#d4af6a]/28 bg-[#070914]/82 px-4 py-2.5 backdrop-blur-md sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onMouseEnter={() => playHoverSfx()}
          onClick={() => {
            playSfxCue("transition_screen");
            onGoHome();
          }}
          className="cursor-pointer text-left transition hover:opacity-90 active:scale-[0.99]"
          title="Return to Title Screen"
        >
          <IgwTitleLogo compact />
        </button>

        <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2" aria-label="Main menu navigation">
          {TOP_NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onMouseEnter={() => playHoverSfx()}
                onClick={() => {
                  if (id !== activeSection) {
                    playSfxCue("transition_screen");
                  } else {
                    playSfxCue("ui_click");
                  }
                  onSelectSection(id);
                }}
                className={`font-fate-serif inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold tracking-[0.14em] uppercase transition ${
                  active
                    ? "border-[#f6d77d]/85 bg-gradient-to-b from-[#2b1a23]/90 to-[#14172a]/95 text-[#fff0c2] shadow-[0_0_18px_rgba(245,196,104,0.32),inset_0_0_14px_rgba(225,29,72,0.18)]"
                    : "border-[#d4af6a]/25 bg-[#0c1021]/75 text-[#cfc3a3]/85 hover:border-[#d4af6a]/60 hover:text-[#f6dfa4]"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-[#f6d77d]" : "text-[#d4af6a]/75"}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

interface EmberMote {
  id: number;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  driftPx: number;
  crimson: boolean;
}

const EMBER_MOTES: EmberMote[] = [
  { id: 1, leftPct: 8, sizePx: 4, durationSec: 13, delaySec: -2, driftPx: 22, crimson: false },
  { id: 2, leftPct: 16, sizePx: 3, durationSec: 16, delaySec: -7, driftPx: -18, crimson: true },
  { id: 3, leftPct: 24, sizePx: 5, durationSec: 11, delaySec: -4, driftPx: 28, crimson: false },
  { id: 4, leftPct: 33, sizePx: 3, durationSec: 15, delaySec: -10, driftPx: -24, crimson: false },
  { id: 5, leftPct: 44, sizePx: 4, durationSec: 14, delaySec: -5, driftPx: 14, crimson: true },
  { id: 6, leftPct: 56, sizePx: 3, durationSec: 12, delaySec: -9, driftPx: -20, crimson: false },
  { id: 7, leftPct: 65, sizePx: 5, durationSec: 17, delaySec: -3, driftPx: 26, crimson: true },
  { id: 8, leftPct: 74, sizePx: 3, durationSec: 13, delaySec: -8, driftPx: -16, crimson: false },
  { id: 9, leftPct: 84, sizePx: 4, durationSec: 15, delaySec: -1, driftPx: 20, crimson: false },
  { id: 10, leftPct: 92, sizePx: 3, durationSec: 11, delaySec: -6, driftPx: -22, crimson: true },
];

interface ClickRipple {
  id: number;
  x: number;
  y: number;
}

function resolveDimOpacity(dimStrength: "light" | "medium" | "heavy" | number | undefined): number {
  if (typeof dimStrength === "number") {
    return Math.max(0.15, Math.min(0.95, dimStrength));
  }
  switch (dimStrength) {
    case "light":
      return 0.44;
    case "heavy":
      return 0.78;
    case "medium":
    default:
      return 0.62;
  }
}

export function MainMenuBackdrop({
  children,
  animationQuality = "high",
  showSideBanners = false,
  dimStrength = "medium",
}: {
  children: ReactNode;
  animationQuality?: "high" | "reduced";
  showSideBanners?: boolean;
  dimStrength?: "light" | "medium" | "heavy" | number;
}) {
  const [ripples, setRipples] = useState<ClickRipple[]>([]);
  const nextRippleId = useRef(1);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timer of timersRef.current) {
        window.clearTimeout(timer);
      }
      timersRef.current = [];
    };
  }, []);

  const handlePointerDown = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (animationQuality === "reduced") return;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const id = nextRippleId.current++;
      setRipples((prev) => [...prev.slice(-5), { id, x, y }]);
      const timer = window.setTimeout(() => {
        setRipples((prev) => prev.filter((item) => item.id !== id));
      }, 540);
      timersRef.current.push(timer);
    },
    [animationQuality]
  );

  const dimOpacity = resolveDimOpacity(dimStrength);

  return (
    <div
      data-animation-quality={animationQuality}
      onMouseDown={handlePointerDown}
      className="fixed inset-0 z-50 overflow-hidden bg-[#060812] text-[#e7dec8]"
    >
      {/* Background image with slow Ken Burns drift */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src="/assets/main-menu-bg.jpg"
          alt=""
          aria-hidden="true"
          className={`h-full w-full object-cover object-center ${
            animationQuality === "high" ? "igw-bg-drift" : ""
          }`}
        />
      </div>

      {/* Atmospheric obsidian-indigo vignette & readability dim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 42%, rgba(8, 11, 24, ${Math.max(
            0.25,
            dimOpacity - 0.18
          )}) 0%, rgba(6, 8, 18, ${dimOpacity}) 62%, rgba(4, 5, 12, ${Math.min(
            0.94,
            dimOpacity + 0.2
          )}) 100%)`,
        }}
      />

      {/* Rotating Grail Magic Circle SVG overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden opacity-55"
      >
        <div
          className={`h-[min(86vw,720px)] w-[min(86vw,720px)] ${
            animationQuality === "high" ? "igw-circle-spin" : ""
          }`}
        >
          <HexMagicCircleSvg className="h-full w-full" />
        </div>
        <div
          className={`absolute h-[min(56vw,460px)] w-[min(56vw,460px)] opacity-60 ${
            animationQuality === "high" ? "igw-circle-spin-reverse" : ""
          }`}
        >
          <HexMagicCircleSvg className="h-full w-full" />
        </div>
      </div>

      {/* Optional crimson temple side banners for Waiting Room & Intro Sequence */}
      {showSideBanners && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 inset-x-0 hidden lg:block">
          <div className="absolute top-0 left-5 h-[78vh] w-16 border-x border-[#d4af6a]/35 bg-gradient-to-b from-rose-950/70 via-[#3b0a17]/65 to-transparent shadow-[0_0_28px_rgba(190,18,60,0.28)]">
            <div className="mx-auto mt-6 h-10 w-10 rotate-45 border border-[#f6d77d]/50 bg-[#0b0e1d]/70" />
            <div className="mx-auto mt-8 h-[48vh] w-[1px] bg-gradient-to-b from-[#d4af6a]/50 via-[#d4af6a]/20 to-transparent" />
          </div>
          <div className="absolute top-0 right-5 h-[78vh] w-16 border-x border-[#d4af6a]/35 bg-gradient-to-b from-rose-950/70 via-[#3b0a17]/65 to-transparent shadow-[0_0_28px_rgba(190,18,60,0.28)]">
            <div className="mx-auto mt-6 h-10 w-10 rotate-45 border border-[#f6d77d]/50 bg-[#0b0e1d]/70" />
            <div className="mx-auto mt-8 h-[48vh] w-[1px] bg-gradient-to-b from-[#d4af6a]/50 via-[#d4af6a]/20 to-transparent" />
          </div>
        </div>
      )}

      {/* Subtle rising mana ember motes */}
      {animationQuality === "high" && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {EMBER_MOTES.map((mote) => (
            <span
              key={mote.id}
              className="igw-ember absolute -bottom-4 rounded-full"
              style={
                {
                  left: `${mote.leftPct}%`,
                  width: `${mote.sizePx}px`,
                  height: `${mote.sizePx}px`,
                  animationDelay: `${mote.delaySec}s`,
                  "--igw-ember-duration": `${mote.durationSec}s`,
                  "--igw-ember-drift": `${mote.driftPx}px`,
                  background: mote.crimson
                    ? "radial-gradient(circle, #fda4af 0%, #e11d48 70%, transparent 100%)"
                    : "radial-gradient(circle, #fef08a 0%, #d4af6a 70%, transparent 100%)",
                  boxShadow: mote.crimson
                    ? "0 0 10px rgba(225, 29, 72, 0.8)"
                    : "0 0 10px rgba(245, 196, 104, 0.8)",
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Interactive click-spark ripples */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {ripples.map((ripple) => (
          <span
            key={ripple.id}
            className="igw-click-ripple absolute h-14 w-14 rounded-full border border-[#f6d77d]/75 shadow-[0_0_16px_rgba(246,215,125,0.55),inset_0_0_12px_rgba(225,29,72,0.35)]"
            style={{ left: ripple.x, top: ripple.y }}
          />
        ))}
      </div>

      {/* Foreground content */}
      <div className="relative z-10 flex h-full w-full flex-col">{children}</div>
    </div>
  );
}
