import type { ReactNode } from "react";

export type SkillIconCategory =
  | "Masters"
  | "Servants"
  | "Core & Investigation"
  | "Items & Equipment";

export type SkillIconTone =
  | "gold"
  | "teal"
  | "crimson"
  | "azure"
  | "violet"
  | "emerald"
  | "amber"
  | "slate";

export interface SkillIconRegistryEntry {
  id: string;
  label: string;
  category: SkillIconCategory;
  ownerOrGroup: string;
  defaultTone: SkillIconTone;
}

interface SkillIconDefinition extends SkillIconRegistryEntry {
  render: (accent: string, secondary: string) => ReactNode;
}

const TONE_PALETTES: Record<
  SkillIconTone,
  { primary: string; secondary: string; glow: string; border: string }
> = {
  gold: {
    primary: "#facc15",
    secondary: "#c8aa6e",
    glow: "rgba(250, 204, 21, 0.28)",
    border: "border-[#facc15]/55",
  },
  teal: {
    primary: "#2dd4bf",
    secondary: "#14b8a6",
    glow: "rgba(45, 212, 191, 0.25)",
    border: "border-teal-400/50",
  },
  crimson: {
    primary: "#fb7185",
    secondary: "#e11d48",
    glow: "rgba(244, 63, 94, 0.28)",
    border: "border-rose-400/55",
  },
  azure: {
    primary: "#60a5fa",
    secondary: "#3b82f6",
    glow: "rgba(59, 130, 246, 0.28)",
    border: "border-sky-400/55",
  },
  violet: {
    primary: "#c084fc",
    secondary: "#8b5cf6",
    glow: "rgba(168, 85, 247, 0.28)",
    border: "border-violet-400/55",
  },
  emerald: {
    primary: "#34d399",
    secondary: "#10b981",
    glow: "rgba(16, 185, 129, 0.26)",
    border: "border-emerald-400/55",
  },
  amber: {
    primary: "#fbbf24",
    secondary: "#d97706",
    glow: "rgba(245, 158, 11, 0.28)",
    border: "border-amber-400/55",
  },
  slate: {
    primary: "#cbd5e1",
    secondary: "#64748b",
    glow: "rgba(148, 163, 184, 0.22)",
    border: "border-slate-400/45",
  },
};

export function getMasterSkillIconId(masterId: string, slot: string): string {
  return `${masterId}:${slot}`;
}

export function getServantSkillIconId(servantId: string, slot: string): string {
  return `${servantId}:${slot}`;
}

// ============================================================================
// MASTER ICONS (7 Masters × 5 = 35)
// ============================================================================
const MASTER_ICONS: SkillIconDefinition[] = [
  // Kiritsugu Emiya
  {
    id: "kiritsugu:PASSIVE",
    label: "Shadow Hunter",
    category: "Masters",
    ownerOrGroup: "Kiritsugu Emiya",
    defaultTone: "slate",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="10" stroke={s} strokeWidth="1.5" strokeDasharray="3 2" fill="none" />
        <path d="M16 4v5M16 23v5M4 16h5M23 16h5" stroke={p} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M11 19l5-10 5 10-5-3z" fill={p} opacity="0.9" />
      </>
    ),
  },
  {
    id: "kiritsugu:SKILL_1",
    label: "Time Alter (Double Accel)",
    category: "Masters",
    ownerOrGroup: "Kiritsugu Emiya",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="10.5" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 9v7l5 3" stroke={p} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M23 7l3 3-3 3M6 20l-2-3 3-2" stroke={s} strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="16" cy="16" r="2" fill={s} />
      </>
    ),
  },
  {
    id: "kiritsugu:SKILL_2",
    label: "Contender (Origin Bullet)",
    category: "Masters",
    ownerOrGroup: "Kiritsugu Emiya",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M6 21l11-11 4 4-11 11H6v-4z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M18 9l4-4 3 3-4 4" fill={s} />
        <path d="M8 10l4 4M11 7l3 3" stroke={p} strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="24" cy="8" r="2.2" fill={p} />
      </>
    ),
  },
  {
    id: "kiritsugu:SKILL_3",
    label: "Explosive Trap (C4)",
    category: "Masters",
    ownerOrGroup: "Kiritsugu Emiya",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <rect x="7" y="13" width="18" height="12" rx="2" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M11 13V9h10v4" stroke={s} strokeWidth="1.6" fill="none" />
        <path d="M16 5l1.5 3 3 .5-2.2 2 .5 3-2.8-1.5L13.2 13.5l.5-3-2.2-2 3-.5z" fill={p} />
        <circle cx="16" cy="19" r="2" fill={s} />
      </>
    ),
  },
  {
    id: "kiritsugu:SKILL_4",
    label: "Sniper Perch",
    category: "Masters",
    ownerOrGroup: "Kiritsugu Emiya",
    defaultTone: "emerald",
    render: (p, s) => (
      <>
        <path d="M5 25l6-8h10l6 8" stroke={s} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <circle cx="16" cy="11" r="6" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 3v4M16 15v4M8 11h4M20 11h4" stroke={p} strokeWidth="1.5" />
        <circle cx="16" cy="11" r="1.5" fill={p} />
      </>
    ),
  },

  // Kirei Kotomine
  {
    id: "kirei:PASSIVE",
    label: "Iron Will",
    category: "Masters",
    ownerOrGroup: "Kirei Kotomine",
    defaultTone: "slate",
    render: (p, s) => (
      <>
        <path d="M16 4l10 4v7c0 6.5-4.3 11.3-10 13-5.7-1.7-10-6.5-10-13V8l10-4z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 8v15M11 13h10" stroke={s} strokeWidth="2.2" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "kirei:SKILL_1",
    label: "Black Keys",
    category: "Masters",
    ownerOrGroup: "Kirei Kotomine",
    defaultTone: "slate",
    render: (p, s) => (
      <>
        <path d="M8 24L24 8M13 25L25 13M7 19L19 7" stroke={p} strokeWidth="2" strokeLinecap="round" />
        <path d="M22 6l4 4M18 6l8 8" stroke={s} strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "kirei:SKILL_2",
    label: "Bajiquan",
    category: "Masters",
    ownerOrGroup: "Kirei Kotomine",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M8 17l4-6h8l4 6-3 7H11l-3-7z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M12 11v5M16 10v6M20 11v5" stroke={s} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M5 10l4 2M27 10l-4 2" stroke={p} strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "kirei:SKILL_3",
    label: "Church Blessing",
    category: "Masters",
    ownerOrGroup: "Kirei Kotomine",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <path d="M16 5v22M9 12h14" stroke={p} strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="16" cy="12" r="7" stroke={s} strokeWidth="1.4" strokeDasharray="2 2" fill="none" />
      </>
    ),
  },
  {
    id: "kirei:SKILL_4",
    label: "Seal Breaker",
    category: "Masters",
    ownerOrGroup: "Kirei Kotomine",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="10" stroke={s} strokeWidth="1.6" fill="none" />
        <path d="M10 10l12 12M22 10L10 22" stroke={p} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M16 4l2 4h-4z" fill={p} />
      </>
    ),
  },

  // Tokiomi Tohsaka
  {
    id: "tokiomi:PASSIVE",
    label: "Noble Lineage",
    category: "Masters",
    ownerOrGroup: "Tokiomi Tohsaka",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <path d="M6 21l3-10 7 5 7-5 3 10H6z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <circle cx="16" cy="9" r="2" fill={s} />
        <circle cx="8.5" cy="9" r="1.5" fill={p} />
        <circle cx="23.5" cy="9" r="1.5" fill={p} />
      </>
    ),
  },
  {
    id: "tokiomi:SKILL_1",
    label: "Gandr",
    category: "Masters",
    ownerOrGroup: "Tokiomi Tohsaka",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="6" stroke={p} strokeWidth="1.8" fill="none" />
        <circle cx="16" cy="16" r="2.5" fill={s} />
        <path d="M6 16h4M22 16h4M16 6v4M16 22v4" stroke={p} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "tokiomi:SKILL_2",
    label: "Jewel Burst (Fire)",
    category: "Masters",
    ownerOrGroup: "Tokiomi Tohsaka",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <polygon points="16,4 25,13 16,27 7,13" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 9l4 6-4 7-4-7z" fill={s} opacity="0.85" />
        <path d="M5 7l3 2M27 7l-3 2" stroke={p} strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "tokiomi:SKILL_3",
    label: "Elegant Barrier",
    category: "Masters",
    ownerOrGroup: "Tokiomi Tohsaka",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <polygon points="16,4 26,10 26,22 16,28 6,22 6,10" stroke={p} strokeWidth="1.8" fill="none" />
        <polygon points="16,9 21,12.5 21,19.5 16,23 11,19.5 11,12.5" stroke={s} strokeWidth="1.5" fill="none" />
      </>
    ),
  },
  {
    id: "tokiomi:SKILL_4",
    label: "Aristocrat's Flow",
    category: "Masters",
    ownerOrGroup: "Tokiomi Tohsaka",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <path d="M6 18c4-6 8-6 10 0s6 6 10 0" stroke={p} strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M6 12c4-6 8-6 10 0s6 6 10 0" stroke={s} strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <circle cx="25" cy="12" r="2" fill={p} />
      </>
    ),
  },

  // Kayneth El-Melloi
  {
    id: "kayneth:PASSIVE",
    label: "Volumen Hydrargyrum",
    category: "Masters",
    ownerOrGroup: "Kayneth El-Melloi",
    defaultTone: "slate",
    render: (p, s) => (
      <>
        <path d="M16 5c5 4 9 9 9 14a9 9 0 0 1-18 0c0-5 4-10 9-14z" stroke={p} strokeWidth="1.8" fill="none" />
        <circle cx="13" cy="19" r="2.2" fill={s} />
        <circle cx="19" cy="16" r="1.5" fill={p} />
      </>
    ),
  },
  {
    id: "kayneth:SKILL_1",
    label: "Mercury Whip",
    category: "Masters",
    ownerOrGroup: "Kayneth El-Melloi",
    defaultTone: "slate",
    render: (p, s) => (
      <>
        <path d="M7 25c2-8 12-5 12-13 0-4-4-6-7-4" stroke={p} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M19 10l6-4-2 6" stroke={s} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
      </>
    ),
  },
  {
    id: "kayneth:SKILL_2",
    label: "Mercury Sensor",
    category: "Masters",
    ownerOrGroup: "Kayneth El-Melloi",
    defaultTone: "teal",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="4" fill={p} />
        <circle cx="16" cy="16" r="8" stroke={s} strokeWidth="1.5" strokeDasharray="3 2" fill="none" />
        <circle cx="16" cy="16" r="12" stroke={p} strokeWidth="1.2" opacity="0.6" fill="none" />
      </>
    ),
  },
  {
    id: "kayneth:SKILL_3",
    label: "Arcane Fortress",
    category: "Masters",
    ownerOrGroup: "Kayneth El-Melloi",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <path d="M7 26V11l3-3v3h4V8l4 0v3h4V8l3 3v15H7z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <path d="M13 26v-6h6v6" stroke={s} strokeWidth="1.6" fill="none" />
      </>
    ),
  },
  {
    id: "kayneth:SKILL_4",
    label: "Master's Domain",
    category: "Masters",
    ownerOrGroup: "Kayneth El-Melloi",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="10.5" stroke={s} strokeWidth="1.5" fill="none" />
        <polygon points="16,7 24,21 8,21" stroke={p} strokeWidth="1.8" fill="none" />
        <circle cx="16" cy="16" r="2" fill={p} />
      </>
    ),
  },

  // Waver Velvet
  {
    id: "waver:PASSIVE",
    label: "Analytical Eye",
    category: "Masters",
    ownerOrGroup: "Waver Velvet",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <path d="M4 16s4.5-7 12-7 12 7 12 7-4.5 7-12 7-12-7-12-7z" stroke={p} strokeWidth="1.8" fill="none" />
        <circle cx="16" cy="16" r="3.5" stroke={s} strokeWidth="1.8" fill="none" />
        <circle cx="16" cy="16" r="1.2" fill={p} />
      </>
    ),
  },
  {
    id: "waver:SKILL_1",
    label: "Field Analysis",
    category: "Masters",
    ownerOrGroup: "Waver Velvet",
    defaultTone: "teal",
    render: (p, s) => (
      <>
        <rect x="6" y="6" width="20" height="20" rx="2" stroke={s} strokeWidth="1.5" fill="none" />
        <path d="M6 12h20M6 20h20M12 6v20M20 6v20" stroke={s} strokeWidth="1" opacity="0.6" />
        <circle cx="16" cy="16" r="4" stroke={p} strokeWidth="2" fill="none" />
      </>
    ),
  },
  {
    id: "waver:SKILL_2",
    label: "Decipher Legend",
    category: "Masters",
    ownerOrGroup: "Waver Velvet",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <path d="M7 6h14l4 4v16H7V6z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M11 13h10M11 17h10M11 21h6" stroke={s} strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "waver:SKILL_3",
    label: "Tactical Plan",
    category: "Masters",
    ownerOrGroup: "Waver Velvet",
    defaultTone: "emerald",
    render: (p, s) => (
      <>
        <circle cx="9" cy="23" r="2.5" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M11 21l8-8" stroke={p} strokeWidth="1.8" strokeDasharray="2 2" />
        <path d="M17 9l6 0 0 6" stroke={s} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M23 9l-5 5" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "waver:SKILL_4",
    label: "Calculated Retreat",
    category: "Masters",
    ownerOrGroup: "Waver Velvet",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <path d="M23 16H9M14 10l-6 6 6 6" stroke={p} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M20 9l4 3-4 3" stroke={s} strokeWidth="1.5" fill="none" strokeDasharray="2 2" />
      </>
    ),
  },

  // Kariya Matou
  {
    id: "kariya:PASSIVE",
    label: "Crest Worms",
    category: "Masters",
    ownerOrGroup: "Kariya Matou",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <path d="M8 22c0-5 4-6 8-12 4 6 8 7 8 12a8 8 0 0 1-16 0z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M12 18c2-2 6-2 8 0" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="13" cy="14" r="1.2" fill={p} />
        <circle cx="19" cy="14" r="1.2" fill={p} />
      </>
    ),
  },
  {
    id: "kariya:SKILL_1",
    label: "Spy Swarm",
    category: "Masters",
    ownerOrGroup: "Kariya Matou",
    defaultTone: "teal",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="2.5" fill={p} />
        <path d="M12 12c-3-2-6 0-5 3s4 2 5 1M20 12c3-2 6 0 5 3s-4 2-5 1" stroke={s} strokeWidth="1.6" fill="none" />
        <circle cx="9" cy="23" r="1.5" fill={p} />
        <circle cx="23" cy="23" r="1.5" fill={p} />
      </>
    ),
  },
  {
    id: "kariya:SKILL_2",
    label: "Blood Sacrifice",
    category: "Masters",
    ownerOrGroup: "Kariya Matou",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M16 5c4 6 7 10 7 14a7 7 0 0 1-14 0c0-4 3-8 7-14z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 14v8M12 18h8" stroke={s} strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "kariya:SKILL_3",
    label: "Insect Plague",
    category: "Masters",
    ownerOrGroup: "Kariya Matou",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="9.5" stroke={s} strokeWidth="1.4" strokeDasharray="3 2" fill="none" />
        <circle cx="12" cy="13" r="2" fill={p} />
        <circle cx="20" cy="14" r="2" fill={p} />
        <circle cx="15" cy="20" r="2" fill={p} />
      </>
    ),
  },
  {
    id: "kariya:SKILL_4",
    label: "Silent Parasite",
    category: "Masters",
    ownerOrGroup: "Kariya Matou",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M8 22c3-7 5-12 8-12s5 5 8 12" stroke={p} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M12 14l4 4 4-4" stroke={s} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <circle cx="16" cy="8" r="2" fill={s} />
      </>
    ),
  },

  // Ryuunosuke Uryuu
  {
    id: "ryuunosuke:PASSIVE",
    label: "Profane Mind",
    category: "Masters",
    ownerOrGroup: "Ryuunosuke Uryuu",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <circle cx="16" cy="15" r="8" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M12 13l3 2-3 2M20 13l-3 2 3 2" stroke={s} strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <path d="M12 20c2 2 6 2 8 0" stroke={p} strokeWidth="1.6" fill="none" />
      </>
    ),
  },
  {
    id: "ryuunosuke:SKILL_1",
    label: "Night Hunt",
    category: "Masters",
    ownerOrGroup: "Ryuunosuke Uryuu",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M19 6a9 9 0 1 0 7 14 7 7 0 0 1-7-14z" stroke={s} strokeWidth="1.8" fill="none" />
        <path d="M17 14l7 7M21 14l-4 4" stroke={p} strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "ryuunosuke:SKILL_2",
    label: "Macabre Ambush",
    category: "Masters",
    ownerOrGroup: "Ryuunosuke Uryuu",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M7 25L22 10l3-5-5 3L5 23z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <path d="M13 19l4 4" stroke={s} strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "ryuunosuke:SKILL_3",
    label: "Trail of Terror",
    category: "Masters",
    ownerOrGroup: "Ryuunosuke Uryuu",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <path d="M6 23c3-6 7-4 10-9s7-3 10-8" stroke={p} strokeWidth="1.8" strokeDasharray="3 2" fill="none" />
        <circle cx="25" cy="7" r="2.2" fill={s} />
        <path d="M8 10l4 4M12 10l-4 4" stroke={s} strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "ryuunosuke:SKILL_4",
    label: "Sadistic Adrenaline",
    category: "Masters",
    ownerOrGroup: "Ryuunosuke Uryuu",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M17 4L9 17h6l-2 11 10-14h-6z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <circle cx="16" cy="16" r="11" stroke={s} strokeWidth="1.2" strokeDasharray="2 3" fill="none" />
      </>
    ),
  },
];

// ============================================================================
// SERVANT ICONS (8 Servants × 6 = 48)
// ============================================================================
const SERVANT_ICONS: SkillIconDefinition[] = [
  // Artoria Pendragon (Saber)
  {
    id: "artoria:PASSIVE",
    label: "Magic Resistance (A)",
    category: "Servants",
    ownerOrGroup: "Artoria Pendragon",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <path d="M16 4l9 4v7c0 6-4 10.5-9 12.5C11 25.5 7 21 7 15V8l9-4z" stroke={p} strokeWidth="1.8" fill="none" />
        <polygon points="16,9 21,15 16,21 11,15" stroke={s} strokeWidth="1.6" fill="none" />
      </>
    ),
  },
  {
    id: "artoria:SKILL_1",
    label: "Invisible Air (Toggle)",
    category: "Servants",
    ownerOrGroup: "Artoria Pendragon",
    defaultTone: "teal",
    render: (p, s) => (
      <>
        <path d="M6 12c6-4 14-4 20 0M5 17c7-3 15-3 22 0M8 22c5-2 11-2 16 0" stroke={p} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M16 6l2 20" stroke={s} strokeWidth="1.4" strokeDasharray="2 2" />
      </>
    ),
  },
  {
    id: "artoria:SKILL_2",
    label: "Mana Burst",
    category: "Servants",
    ownerOrGroup: "Artoria Pendragon",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <path d="M16 4l3 7 7-2-4 6 5 4-7 1 1 7-5-5-5 5 1-7-7-1 5-4-4-6 7 2z" stroke={p} strokeWidth="1.6" fill="none" strokeLinejoin="round" />
        <circle cx="16" cy="16" r="3" fill={s} />
      </>
    ),
  },
  {
    id: "artoria:SKILL_3",
    label: "Instinct (A)",
    category: "Servants",
    ownerOrGroup: "Artoria Pendragon",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <path d="M16 5v22M5 16h22" stroke={s} strokeWidth="1.4" strokeLinecap="round" />
        <polygon points="16,7 20,16 16,25 12,16" stroke={p} strokeWidth="1.8" fill="none" />
        <circle cx="16" cy="16" r="2.2" fill={p} />
      </>
    ),
  },
  {
    id: "artoria:SKILL_4",
    label: "Strike Air",
    category: "Servants",
    ownerOrGroup: "Artoria Pendragon",
    defaultTone: "teal",
    render: (p, s) => (
      <>
        <path d="M5 16h18M17 10l7 6-7 6" stroke={p} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8 9c4 2 4 12 0 14" stroke={s} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "artoria:NP",
    label: "Excalibur",
    category: "Servants",
    ownerOrGroup: "Artoria Pendragon",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <path d="M16 3l3 5v13h-6V8l3-5z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M9 21h14M16 21v7" stroke={s} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M7 11l4 2M25 11l-4 2" stroke={p} strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },

  // Diarmuid Ua Duibhne (Lancer)
  {
    id: "diarmuid:PASSIVE",
    label: "Eye of the Mind (True)",
    category: "Servants",
    ownerOrGroup: "Diarmuid Ua Duibhne",
    defaultTone: "emerald",
    render: (p, s) => (
      <>
        <path d="M5 16s4.5-6 11-6 11 6 11 6-4.5 6-11 6-11-6-11-6z" stroke={p} strokeWidth="1.8" fill="none" />
        <polygon points="16,12 19,16 16,20 13,16" fill={s} />
      </>
    ),
  },
  {
    id: "diarmuid:SKILL_1",
    label: "Gáe Buidhe (Yellow Spear)",
    category: "Servants",
    ownerOrGroup: "Diarmuid Ua Duibhne",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <path d="M6 26L23 9" stroke={p} strokeWidth="2" strokeLinecap="round" />
        <polygon points="26,6 24,13 19,8" fill={p} />
        <path d="M12 14l6 6" stroke={s} strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "diarmuid:SKILL_2",
    label: "Gáe Dearg (Red Spear)",
    category: "Servants",
    ownerOrGroup: "Diarmuid Ua Duibhne",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M6 26L23 9" stroke={p} strokeWidth="2.2" strokeLinecap="round" />
        <polygon points="27,5 24,14 18,8" fill={p} />
        <circle cx="14" cy="18" r="4" stroke={s} strokeWidth="1.4" strokeDasharray="2 2" fill="none" />
      </>
    ),
  },
  {
    id: "diarmuid:SKILL_3",
    label: "Agile Charge",
    category: "Servants",
    ownerOrGroup: "Diarmuid Ua Duibhne",
    defaultTone: "emerald",
    render: (p, s) => (
      <>
        <path d="M5 20l9-8 4 4 8-8" stroke={p} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M21 8h5v5" stroke={s} strokeWidth="2" fill="none" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "diarmuid:SKILL_4",
    label: "Love Spot",
    category: "Servants",
    ownerOrGroup: "Diarmuid Ua Duibhne",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="10" stroke={s} strokeWidth="1.4" strokeDasharray="3 2" fill="none" />
        <path d="M16 10l2 4 4 .5-3 3 .8 4-3.8-2-3.8 2 .8-4-3-3 4-.5z" fill={p} />
      </>
    ),
  },
  {
    id: "diarmuid:NP",
    label: "Twin Spear Assault",
    category: "Servants",
    ownerOrGroup: "Diarmuid Ua Duibhne",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <path d="M6 26L25 7M26 26L7 7" stroke={p} strokeWidth="2" strokeLinecap="round" />
        <polygon points="27,5 25,11 21,7" fill={s} />
        <polygon points="5,5 11,7 7,11" fill={p} />
      </>
    ),
  },

  // Gilgamesh (Archer)
  {
    id: "gilgamesh:PASSIVE",
    label: "Independent Action (A)",
    category: "Servants",
    ownerOrGroup: "Gilgamesh",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <circle cx="9" cy="16" r="3" stroke={s} strokeWidth="1.8" fill="none" />
        <circle cx="23" cy="16" r="3" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M12 16h8" stroke={p} strokeWidth="1.6" strokeDasharray="2 2" />
      </>
    ),
  },
  {
    id: "gilgamesh:SKILL_1",
    label: "Gate of Babylon",
    category: "Servants",
    ownerOrGroup: "Gilgamesh",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="10" stroke={s} strokeWidth="1.5" strokeDasharray="3 2" fill="none" />
        <path d="M10 9l12 12M16 6v14M22 9L10 21" stroke={p} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "gilgamesh:SKILL_2",
    label: "Enkidu (Chains of Heaven)",
    category: "Servants",
    ownerOrGroup: "Gilgamesh",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <rect x="6" y="13" width="8" height="6" rx="3" stroke={p} strokeWidth="1.8" fill="none" transform="rotate(-35 10 16)" />
        <rect x="18" y="13" width="8" height="6" rx="3" stroke={p} strokeWidth="1.8" fill="none" transform="rotate(-35 22 16)" />
        <path d="M13 18l6-4" stroke={s} strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "gilgamesh:SKILL_3",
    label: "Golden Armor",
    category: "Servants",
    ownerOrGroup: "Gilgamesh",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <path d="M8 8l8-3 8 3v9c0 6-3.5 9.5-8 11-4.5-1.5-8-5-8-11V8z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M11 12l5 4 5-4M11 17l5 4 5-4" stroke={s} strokeWidth="1.6" fill="none" />
      </>
    ),
  },
  {
    id: "gilgamesh:SKILL_4",
    label: "Endless Treasury",
    category: "Servants",
    ownerOrGroup: "Gilgamesh",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <rect x="6" y="12" width="20" height="13" rx="2" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M6 12l3-5h14l3 5" stroke={s} strokeWidth="1.8" fill="none" />
        <circle cx="16" cy="18" r="2.2" fill={p} />
      </>
    ),
  },
  {
    id: "gilgamesh:NP",
    label: "Enuma Elish (Ea)",
    category: "Servants",
    ownerOrGroup: "Gilgamesh",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M16 4l4 5v11l-4 4-4-4V9l4-5z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M12 11h8M12 15h8M12 19h8" stroke={s} strokeWidth="1.6" />
        <path d="M16 24v5" stroke={p} strokeWidth="2.2" strokeLinecap="round" />
      </>
    ),
  },

  // Iskandar (Rider)
  {
    id: "iskandar:PASSIVE",
    label: "Riding (A+)",
    category: "Servants",
    ownerOrGroup: "Iskandar",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <circle cx="16" cy="17" r="8" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 9v16M8 17h16M10.5 11.5l11 11M21.5 11.5l-11 11" stroke={s} strokeWidth="1.3" />
      </>
    ),
  },
  {
    id: "iskandar:SKILL_1",
    label: "Gordius Wheel",
    category: "Servants",
    ownerOrGroup: "Iskandar",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <circle cx="11" cy="21" r="5" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 20h10l-3-8h-9l-2 5" stroke={s} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <path d="M20 7l4 4-4 4" stroke={p} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "iskandar:SKILL_2",
    label: "Conqueror's Charisma",
    category: "Servants",
    ownerOrGroup: "Iskandar",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <path d="M8 26V6l14 4-14 5" stroke={p} strokeWidth="2" fill="none" strokeLinejoin="round" />
        <circle cx="21" cy="20" r="4" stroke={s} strokeWidth="1.6" fill="none" />
      </>
    ),
  },
  {
    id: "iskandar:SKILL_3",
    label: "Chariot Flight",
    category: "Servants",
    ownerOrGroup: "Iskandar",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <path d="M5 19c4-6 10-8 21-10-4 7-10 11-16 12" stroke={p} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M11 23l12-8" stroke={s} strokeWidth="1.6" strokeDasharray="2 2" />
      </>
    ),
  },
  {
    id: "iskandar:SKILL_4",
    label: "Via Expugnatio",
    category: "Servants",
    ownerOrGroup: "Iskandar",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <path d="M17 4L10 15h6l-3 13 10-14h-6z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <circle cx="16" cy="16" r="10.5" stroke={s} strokeWidth="1.2" fill="none" />
      </>
    ),
  },
  {
    id: "iskandar:NP",
    label: "Ionioi Hetairoi",
    category: "Servants",
    ownerOrGroup: "Iskandar",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="10.5" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M11 22V12l2-2 2 2v10M17 22V10l2-2 2 2v12" stroke={s} strokeWidth="1.8" fill="none" />
      </>
    ),
  },

  // Gilles de Rais (Caster)
  {
    id: "gilles:PASSIVE",
    label: "Prelati's Spellbook",
    category: "Servants",
    ownerOrGroup: "Gilles de Rais",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <path d="M6 7h9c1.5 0 2 1 2 2v16c-1-1-2.5-1-4-1H6V7zM26 7h-9c-1.5 0-2 1-2 2v16c1-1 2.5-1 4-1h7V7z" stroke={p} strokeWidth="1.7" fill="none" />
        <circle cx="16" cy="14" r="2.2" fill={s} />
      </>
    ),
  },
  {
    id: "gilles:SKILL_1",
    label: "Summon Sea Horrors",
    category: "Servants",
    ownerOrGroup: "Gilles de Rais",
    defaultTone: "teal",
    render: (p, s) => (
      <>
        <path d="M9 24c0-7 3-13 7-13s7 6 7 13" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M6 25c3-3 5-3 6 0M20 25c1-3 3-3 6 0" stroke={s} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <circle cx="14" cy="16" r="1.3" fill={p} />
        <circle cx="18" cy="16" r="1.3" fill={p} />
      </>
    ),
  },
  {
    id: "gilles:SKILL_2",
    label: "Tentacle Spiral",
    category: "Servants",
    ownerOrGroup: "Gilles de Rais",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <path d="M16 16c0-2 2-3 4-2s2 5-1 7-7 1-8-3 2-9 7-9 9 4 9 9" stroke={p} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <circle cx="16" cy="16" r="2" fill={s} />
      </>
    ),
  },
  {
    id: "gilles:SKILL_3",
    label: "Profane Ritual",
    category: "Servants",
    ownerOrGroup: "Gilles de Rais",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="10" stroke={s} strokeWidth="1.6" fill="none" />
        <polygon points="16,7 23,22 9,22" stroke={p} strokeWidth="1.6" fill="none" />
        <polygon points="16,25 23,10 9,10" stroke={p} strokeWidth="1.2" opacity="0.75" fill="none" />
      </>
    ),
  },
  {
    id: "gilles:SKILL_4",
    label: "Sacrifice the Summoned",
    category: "Servants",
    ownerOrGroup: "Gilles de Rais",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="6" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 4v4M16 24v4M4 16h4M24 16h4M7.5 7.5l3 3M21.5 21.5l3 3M24.5 7.5l-3 3M10.5 21.5l-3 3" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "gilles:NP",
    label: "Giant Horror",
    category: "Servants",
    ownerOrGroup: "Gilles de Rais",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <path d="M8 25c0-10 3-18 8-18s8 8 8 18" stroke={p} strokeWidth="2" fill="none" />
        <circle cx="13" cy="14" r="1.5" fill={s} />
        <circle cx="19" cy="14" r="1.5" fill={s} />
        <circle cx="16" cy="18" r="1.8" fill={p} />
        <path d="M6 25h20" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },

  // Hassan of the Hundred Personas (Assassin)
  {
    id: "hassan:PASSIVE",
    label: "Presence Concealment (A+)",
    category: "Servants",
    ownerOrGroup: "Hassan",
    defaultTone: "slate",
    render: (p, s) => (
      <>
        <path d="M9 12c0-4 3-6 7-6s7 2 7 6v5c0 4-3 8-7 9-4-1-7-5-7-9v-5z" stroke={p} strokeWidth="1.8" strokeDasharray="3 2" fill="none" />
        <path d="M12 14h2M18 14h2" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "hassan:SKILL_1",
    label: "Split Persona (Recon)",
    category: "Servants",
    ownerOrGroup: "Hassan",
    defaultTone: "teal",
    render: (p, s) => (
      <>
        <circle cx="11" cy="12" r="4" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M6 24c0-3.5 2.5-5.5 5-5.5s5 2 5 5.5" stroke={p} strokeWidth="1.8" fill="none" />
        <circle cx="21" cy="12" r="4" stroke={s} strokeWidth="1.6" strokeDasharray="2 2" fill="none" />
        <path d="M16 24c0-3.5 2.5-5.5 5-5.5s5 2 5 5.5" stroke={s} strokeWidth="1.6" strokeDasharray="2 2" fill="none" />
      </>
    ),
  },
  {
    id: "hassan:SKILL_2",
    label: "Shadow Daggers",
    category: "Servants",
    ownerOrGroup: "Hassan",
    defaultTone: "slate",
    render: (p, s) => (
      <>
        <path d="M7 22L19 10M13 25L25 13" stroke={p} strokeWidth="2" strokeLinecap="round" />
        <path d="M17 8l4 4M21 12l4 4" stroke={s} strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "hassan:SKILL_3",
    label: "Body Swap",
    category: "Servants",
    ownerOrGroup: "Hassan",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <path d="M7 12h15M18 8l4 4-4 4" stroke={p} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M25 20H10M14 16l-4 4 4 4" stroke={s} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  {
    id: "hassan:SKILL_4",
    label: "Throat Strike",
    category: "Servants",
    ownerOrGroup: "Hassan",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M6 22L22 6l4 4-16 16-5 1z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <path d="M19 19l5 5M24 19l-5 5" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "hassan:NP",
    label: "Zabaniya: Delusional Illusion",
    category: "Servants",
    ownerOrGroup: "Hassan",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <circle cx="16" cy="9" r="3" stroke={p} strokeWidth="1.6" fill="none" />
        <circle cx="9" cy="18" r="3" stroke={s} strokeWidth="1.6" fill="none" />
        <circle cx="23" cy="18" r="3" stroke={s} strokeWidth="1.6" fill="none" />
        <circle cx="16" cy="24" r="2.5" fill={p} />
      </>
    ),
  },

  // Lancelot (Berserker)
  {
    id: "lancelot:PASSIVE",
    label: "Mad Enhancement (C)",
    category: "Servants",
    ownerOrGroup: "Lancelot",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M16 5l4 6 5-3-2 7 4 4-6 2-5 6-5-6-6-2 4-4-2-7 5 3z" stroke={p} strokeWidth="1.7" fill="none" strokeLinejoin="round" />
        <circle cx="13" cy="15" r="1.5" fill={s} />
        <circle cx="19" cy="15" r="1.5" fill={s} />
      </>
    ),
  },
  {
    id: "lancelot:SKILL_1",
    label: "Knight of Owner",
    category: "Servants",
    ownerOrGroup: "Lancelot",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <path d="M9 24V11l4-4h6l4 4v13" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 7v17M11 15h10" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "lancelot:SKILL_2",
    label: "For Someone's Glory (Passive)",
    category: "Servants",
    ownerOrGroup: "Lancelot",
    defaultTone: "slate",
    render: (p, s) => (
      <>
        <path d="M10 11c0-3 3-5 6-5s6 2 6 5v9l-6 5-6-5v-9z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M7 22l18-12" stroke={s} strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "lancelot:SKILL_3",
    label: "Relentless Fury",
    category: "Servants",
    ownerOrGroup: "Lancelot",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M7 18c2-7 7-11 9-13 2 5 6 6 9 13a9 9 0 0 1-18 0z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M13 21c1-3 3-4 3-7 2 2 3 4 3 7" stroke={s} strokeWidth="1.8" fill="none" />
      </>
    ),
  },
  {
    id: "lancelot:SKILL_4",
    label: "Crushing Blow",
    category: "Servants",
    ownerOrGroup: "Lancelot",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <path d="M11 6h10v7H11z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 13v13M9 25h14" stroke={s} strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "lancelot:NP",
    label: "Arondight",
    category: "Servants",
    ownerOrGroup: "Lancelot",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <path d="M16 3l3 6v12h-6V9l3-6z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M10 21h12M16 21v7" stroke={s} strokeWidth="2" strokeLinecap="round" />
        <path d="M8 15c-2-2-2-5 0-7M24 15c2-2 2-5 0-7" stroke={s} strokeWidth="1.5" fill="none" />
      </>
    ),
  },

  // B.B. (Extra)
  {
    id: "bb:PASSIVE",
    label: "Self-Modification (EX)",
    category: "Servants",
    ownerOrGroup: "B.B.",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <rect x="8" y="8" width="16" height="16" rx="3" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M12 16h8M16 12v8" stroke={s} strokeWidth="2" strokeLinecap="round" />
        <path d="M5 12h3M5 20h3M24 12h3M24 20h3" stroke={p} strokeWidth="1.5" />
      </>
    ),
  },
  {
    id: "bb:SKILL_1",
    label: "Domina Coronam (Passive)",
    category: "Servants",
    ownerOrGroup: "B.B.",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <path d="M6 21l2-10 4 4 4-7 4 7 4-4 2 10H6z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <circle cx="16" cy="24" r="1.5" fill={s} />
      </>
    ),
  },
  {
    id: "bb:SKILL_2",
    label: "Ten Crowns",
    category: "Servants",
    ownerOrGroup: "B.B.",
    defaultTone: "emerald",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="10" stroke={s} strokeWidth="1.5" strokeDasharray="2 2" fill="none" />
        <path d="M16 9v14M9 16h14" stroke={p} strokeWidth="2.4" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "bb:SKILL_3",
    label: "Aurea Poculum",
    category: "Servants",
    ownerOrGroup: "B.B.",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <path d="M9 7h14l-2 9a5 5 0 0 1-10 0L9 7z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 21v5M11 26h10" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "bb:SKILL_4",
    label: "Bug Injection",
    category: "Servants",
    ownerOrGroup: "B.B.",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <ellipse cx="16" cy="17" rx="5" ry="6" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M13 10l-2-3M19 10l2-3M8 15h3M21 15h3M8 20h3M21 20h3" stroke={s} strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "bb:NP",
    label: "C.C.C. (Cursed Cutting Crater)",
    category: "Servants",
    ownerOrGroup: "B.B.",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="10.5" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M8 12l16 8M8 20l16-8M16 6v20" stroke={s} strokeWidth="1.6" />
        <circle cx="16" cy="16" r="3" fill={p} />
      </>
    ),
  },
];

// ============================================================================
// CORE & INVESTIGATION ICONS (6)
// ============================================================================
const CORE_AND_INVESTIGATION_ICONS: SkillIconDefinition[] = [
  {
    id: "basic_strike",
    label: "Basic Strike",
    category: "Core & Investigation",
    ownerOrGroup: "Core Combat",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <path d="M6 26L23 9l3-3-3 3-17 17" stroke={p} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M18 8l6 6M9 21l2 2" stroke={s} strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "command_seal",
    label: "Command Seal",
    category: "Core & Investigation",
    ownerOrGroup: "Command Spells",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M16 4l4 8-4 15-4-15 4-8z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M7 11l6 4-3 9M25 11l-6 4 3 9" stroke={s} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
      </>
    ),
  },
  {
    id: "inv_people",
    label: "Investigate People [V]",
    category: "Core & Investigation",
    ownerOrGroup: "Investigation",
    defaultTone: "emerald",
    render: (p, s) => (
      <>
        <circle cx="13" cy="13" r="6" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M17.5 17.5L25 25" stroke={p} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="13" cy="11.5" r="2" fill={s} />
        <path d="M10 16c.8-1.5 5.2-1.5 6 0" stroke={s} strokeWidth="1.4" fill="none" />
      </>
    ),
  },
  {
    id: "inv_life",
    label: "Investigate Life [L]",
    category: "Core & Investigation",
    ownerOrGroup: "Investigation",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <rect x="6" y="8" width="20" height="16" rx="2" stroke={p} strokeWidth="1.8" fill="none" />
        <circle cx="12" cy="14.5" r="2.2" stroke={s} strokeWidth="1.5" fill="none" />
        <path d="M9.5 20c.8-1.5 4.2-1.5 5 0M17 13h6M17 17h5" stroke={s} strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "inv_field",
    label: "Inspect Bounded Field [B]",
    category: "Core & Investigation",
    ownerOrGroup: "Investigation",
    defaultTone: "teal",
    render: (p, s) => (
      <>
        <polygon points="16,4 26,10 26,22 16,28 6,22 6,10" stroke={p} strokeWidth="1.7" strokeDasharray="3 2" fill="none" />
        <circle cx="16" cy="16" r="4" stroke={s} strokeWidth="1.8" fill="none" />
        <circle cx="16" cy="16" r="1.2" fill={p} />
      </>
    ),
  },
  {
    id: "inv_tracks",
    label: "Search Footprints [F]",
    category: "Core & Investigation",
    ownerOrGroup: "Investigation",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <ellipse cx="11.5" cy="12" rx="2.8" ry="4.5" stroke={p} strokeWidth="1.7" fill="none" />
        <ellipse cx="20.5" cy="19" rx="2.8" ry="4.5" stroke={s} strokeWidth="1.7" fill="none" />
        <circle cx="11.5" cy="18.5" r="1.4" fill={p} />
        <circle cx="20.5" cy="25.5" r="1.4" fill={s} />
      </>
    ),
  },
];

// ============================================================================
// ITEMS & EQUIPMENT ICONS (51)
// ============================================================================
const ITEM_AND_EQUIPMENT_ICONS: SkillIconDefinition[] = [
  // Mobility Gear (4)
  {
    id: "NONE",
    label: "On Foot",
    category: "Items & Equipment",
    ownerOrGroup: "Mobility Gear",
    defaultTone: "slate",
    render: (p, s) => (
      <>
        <path d="M12 24V12l4-4 4 4v12" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <path d="M9 24h5M18 24h5" stroke={s} strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "SKATEBOARD",
    label: "Street Skateboard",
    category: "Items & Equipment",
    ownerOrGroup: "Mobility Gear",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <path d="M5 17h22l-2-3H7l-2 3z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <circle cx="10" cy="21" r="2.2" fill={s} />
        <circle cx="22" cy="21" r="2.2" fill={s} />
      </>
    ),
  },
  {
    id: "INLINE_SKATES",
    label: "Pro Inline Skates",
    category: "Items & Equipment",
    ownerOrGroup: "Mobility Gear",
    defaultTone: "teal",
    render: (p, s) => (
      <>
        <path d="M9 8h6v7l7 3v3H8V8z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <circle cx="10" cy="24" r="1.8" fill={s} />
        <circle cx="15" cy="24" r="1.8" fill={s} />
        <circle cx="20" cy="24" r="1.8" fill={s} />
      </>
    ),
  },
  {
    id: "ROAD_BICYCLE",
    label: "Carbon Road Bicycle",
    category: "Items & Equipment",
    ownerOrGroup: "Mobility Gear",
    defaultTone: "emerald",
    render: (p, s) => (
      <>
        <circle cx="8.5" cy="21" r="4.5" stroke={p} strokeWidth="1.8" fill="none" />
        <circle cx="23.5" cy="21" r="4.5" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M8.5 21l6-9h6l3 9M14.5 12l3 9h-9" stroke={s} strokeWidth="1.6" fill="none" strokeLinejoin="round" />
      </>
    ),
  },

  // Weapons (9)
  {
    id: "STARTER_WEAPON",
    label: "Archetype Standard Armament",
    category: "Items & Equipment",
    ownerOrGroup: "Weapons",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <path d="M7 25L23 9l3-3-3 3-16 16" stroke={p} strokeWidth="2" strokeLinecap="round" />
        <path d="M10 18l4 4" stroke={s} strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "TACTICAL_PISTOL",
    label: "Tactical Pistol",
    category: "Items & Equipment",
    ownerOrGroup: "Weapons",
    defaultTone: "slate",
    render: (p, s) => (
      <>
        <path d="M6 11h19v5H14l-3 9H7l2-9H6v-5z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <path d="M14 16v3h3" stroke={s} strokeWidth="1.4" fill="none" />
      </>
    ),
  },
  {
    id: "SNIPER_RIFLE",
    label: "Sniper Rifle",
    category: "Items & Equipment",
    ownerOrGroup: "Weapons",
    defaultTone: "emerald",
    render: (p, s) => (
      <>
        <path d="M4 18h24M14 18v5h-4l-2-5" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <rect x="12" y="12" width="9" height="3" rx="1" stroke={s} strokeWidth="1.5" fill="none" />
      </>
    ),
  },
  {
    id: "RUNIC_DAGGER",
    label: "Runic Dagger",
    category: "Items & Equipment",
    ownerOrGroup: "Weapons",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <path d="M7 25L22 10l4-5-5 4L6 24z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M12 20l2-2M15 17l2-2" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "SAWED_OFF_SHOTGUN",
    label: "Sawed-Off Shotgun",
    category: "Items & Equipment",
    ownerOrGroup: "Weapons",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <path d="M5 19l5-4h16v3H12l-4 5H5v-4z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <path d="M14 13h10" stroke={s} strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "SUPPRESSED_PISTOL",
    label: "Suppressed Pistol",
    category: "Items & Equipment",
    ownerOrGroup: "Weapons",
    defaultTone: "teal",
    render: (p, s) => (
      <>
        <path d="M5 12h12v4H11l-2 8H6l2-8H5v-4z" stroke={p} strokeWidth="1.8" fill="none" />
        <rect x="17" y="12" width="10" height="4" rx="1" stroke={s} strokeWidth="1.6" fill="none" />
      </>
    ),
  },
  {
    id: "ANTI_MATERIEL_RIFLE",
    label: "Anti-Materiel Rifle",
    category: "Items & Equipment",
    ownerOrGroup: "Weapons",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M3 17h23M25 14v6M11 17v6H7l-2-6" stroke={p} strokeWidth="2" fill="none" strokeLinejoin="round" />
        <path d="M17 17l-2 6M21 17l2 6" stroke={s} strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "TRANQUILIZER_RIFLE",
    label: "Tranquilizer Rifle",
    category: "Items & Equipment",
    ownerOrGroup: "Weapons",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <path d="M5 17h20M12 17v5H8l-2-5" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M22 12l4 2-4 2" stroke={s} strokeWidth="1.6" fill="none" />
      </>
    ),
  },
  {
    id: "SHOCK_BATON",
    label: "Shock Baton",
    category: "Items & Equipment",
    ownerOrGroup: "Weapons",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <path d="M7 25L21 11" stroke={p} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M21 6l3 2-3 3 3 2" stroke={s} strokeWidth="1.7" fill="none" strokeLinecap="round" />
      </>
    ),
  },

  // Consumables (21)
  {
    id: "TAKEOUT_SNACK",
    label: "Takeout Snack",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <path d="M8 13h16l-2 13H10L8 13z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <path d="M12 13V9a4 4 0 0 1 8 0v4" stroke={s} strokeWidth="1.6" fill="none" />
      </>
    ),
  },
  {
    id: "ARCANE_MINE",
    label: "Arcane Mine",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <circle cx="16" cy="18" r="7" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 7v4M9 12l3 2M23 12l-3 2" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="16" cy="18" r="2" fill={s} />
      </>
    ),
  },
  {
    id: "SMOKE_GRENADE",
    label: "Smoke Grenade",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "slate",
    render: (p, s) => (
      <>
        <rect x="11" y="13" width="10" height="13" rx="2" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M13 13V9h6v4M9 9c1-3 5-4 7-2 2-2 6-1 7 2" stroke={s} strokeWidth="1.6" fill="none" />
      </>
    ),
  },
  {
    id: "ARCANE_ALARM",
    label: "Arcane Alarm",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "teal",
    render: (p, s) => (
      <>
        <path d="M10 21V14a6 6 0 0 1 12 0v7H10z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M8 21h16M14 24h4M6 12l2 2M26 12l-2 2" stroke={s} strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "MANA_JEWEL",
    label: "Mana Jewel",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <polygon points="16,4 25,13 16,28 7,13" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M7 13h18M16 4l-3 9 3 15 3-15z" stroke={s} strokeWidth="1.3" fill="none" />
      </>
    ),
  },
  {
    id: "FRAG_GRENADE",
    label: "Frag Grenade",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <ellipse cx="16" cy="18" rx="6.5" ry="8" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M13 10V6h6v4M10 18h12M16 10v16" stroke={s} strokeWidth="1.4" />
      </>
    ),
  },
  {
    id: "FLASHBANG_GRENADE",
    label: "Flashbang Grenade",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <rect x="11" y="10" width="10" height="15" rx="2" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M6 8l4 3M26 8l-4 3M5 17h4M23 17h4" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "EMP_JAMMER",
    label: "EMP Jammer",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <rect x="9" y="13" width="14" height="12" rx="2" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 6v7M11 8a7 7 0 0 1 10 0" stroke={s} strokeWidth="1.7" fill="none" strokeLinecap="round" />
        <circle cx="16" cy="19" r="2" fill={p} />
      </>
    ),
  },
  {
    id: "BREACHING_CHARGE",
    label: "Breaching Charge",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <rect x="7" y="9" width="18" height="16" rx="2" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M11 17l4-4 3 4 3-4" stroke={s} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "ADRENALINE_SYRINGE",
    label: "Adrenaline Syringe",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M8 24l11-11 3 3-11 11H8v-3z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M19 13l5-5M22 6l4 4M11 19l2 2" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "COMBAT_MEDKIT",
    label: "Combat Medkit",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "emerald",
    render: (p, s) => (
      <>
        <rect x="6" y="10" width="20" height="15" rx="2" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M12 10V7h8v3M16 14v7M12.5 17.5h7" stroke={s} strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "KEVLAR_VEST",
    label: "Kevlar Vest",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "slate",
    render: (p, s) => (
      <>
        <path d="M10 6h4l2 3 2-3h4l3 6-3 3v11H10V15l-3-3 3-6z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <path d="M13 15h6M13 20h6" stroke={s} strokeWidth="1.5" />
      </>
    ),
  },
  {
    id: "MYSTIC_AEGIS_CHARM",
    label: "Mystic Aegis Charm",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "teal",
    render: (p, s) => (
      <>
        <path d="M16 5l9 4v7c0 5.5-3.8 9.8-9 11.5C10.8 25.8 7 21.5 7 16V9l9-4z" stroke={p} strokeWidth="1.8" fill="none" />
        <circle cx="16" cy="15" r="3" stroke={s} strokeWidth="1.6" fill="none" />
      </>
    ),
  },
  {
    id: "SERVANT_ETHER_VIAL",
    label: "Servant Ether Vial",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <path d="M13 6h6v4l4 8a5 5 0 0 1-4.5 7h-5A5 5 0 0 1 9 18l4-8V6z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M11 19h10" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "OVERCLOCK_ELIXIR",
    label: "Overclock Elixir",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <circle cx="16" cy="18" r="8" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M13 6h6M16 6v4M14 18l2-4v3h2l-2 4" stroke={s} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "OPTICAL_CLOAK",
    label: "Optical Cloak",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "teal",
    render: (p, s) => (
      <>
        <path d="M16 5l8 18-8-3-8 3 8-18z" stroke={p} strokeWidth="1.8" strokeDasharray="3 2" fill="none" />
        <circle cx="16" cy="14" r="2.2" fill={s} />
      </>
    ),
  },
  {
    id: "VENOM_CALTROPS",
    label: "Venom Caltrops",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "emerald",
    render: (p, s) => (
      <>
        <path d="M16 6l-7 15h14L16 6z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <path d="M16 15l5 8M16 15l-5 8" stroke={s} strokeWidth="1.6" />
      </>
    ),
  },
  {
    id: "THERMAL_GOGGLES",
    label: "Thermal Goggles",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <rect x="5" y="12" width="9" height="8" rx="3" stroke={p} strokeWidth="1.8" fill="none" />
        <rect x="18" y="12" width="9" height="8" rx="3" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M14 15h4" stroke={s} strokeWidth="1.8" />
        <circle cx="9.5" cy="16" r="1.5" fill={s} />
        <circle cx="22.5" cy="16" r="1.5" fill={s} />
      </>
    ),
  },
  {
    id: "DECOY_BEACON",
    label: "Decoy Beacon",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <path d="M12 25l4-10 4 10H12z" stroke={p} strokeWidth="1.8" fill="none" />
        <circle cx="16" cy="11" r="2" fill={s} />
        <path d="M9 11a7 7 0 0 1 14 0" stroke={s} strokeWidth="1.5" fill="none" />
      </>
    ),
  },
  {
    id: "ENERGY_DRINK",
    label: "Sports Energy Drink",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <rect x="11" y="7" width="10" height="19" rx="2" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M17 11l-3 5h3l-2 5" stroke={s} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "INVESTIGATE_PERSON",
    label: "Civilian Dossier Scan",
    category: "Items & Equipment",
    ownerOrGroup: "Consumables",
    defaultTone: "emerald",
    render: (p, s) => (
      <>
        <rect x="7" y="6" width="18" height="20" rx="2" stroke={p} strokeWidth="1.8" fill="none" />
        <circle cx="14" cy="13" r="2.2" stroke={s} strokeWidth="1.5" fill="none" />
        <path d="M10.5 19c1-1.8 6-1.8 7 0M11 22h10" stroke={s} strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },

  // Shop-Only Services, Ammo & Bounded Kits (17)
  {
    id: "QUICK_MEAL",
    label: "Quick Meal",
    category: "Items & Equipment",
    ownerOrGroup: "Shop Services",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <path d="M6 16h20a9 9 0 0 1-20 0z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M12 10c0-2 1-3 0-4M16 10c0-2 1-3 0-4M20 10c0-2 1-3 0-4" stroke={s} strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "AMMO_ORIGIN_BULLET",
    label: "Origin Bullet",
    category: "Items & Equipment",
    ownerOrGroup: "Ammunition",
    defaultTone: "crimson",
    render: (p, s) => (
      <>
        <path d="M13 25V13l3-7 3 7v12h-6z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M13 18h6" stroke={s} strokeWidth="1.6" />
      </>
    ),
  },
  {
    id: "AMMO_C4_CHARGE",
    label: "C4 Demolition Charge",
    category: "Items & Equipment",
    ownerOrGroup: "Ammunition",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <rect x="7" y="11" width="18" height="14" rx="2" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 6v5M12 18h8" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "AMMO_BLACK_KEYS",
    label: "Black Keys Pack",
    category: "Items & Equipment",
    ownerOrGroup: "Ammunition",
    defaultTone: "slate",
    render: (p, s) => (
      <>
        <path d="M8 24L22 10M13 25L25 13" stroke={p} strokeWidth="2" strokeLinecap="round" />
        <path d="M19 7l6 6" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "AMMO_PISTOL_ROUNDS",
    label: "Light Firearm Rounds",
    category: "Items & Equipment",
    ownerOrGroup: "Ammunition",
    defaultTone: "emerald",
    render: (p, s) => (
      <>
        <path d="M10 24V13l2-4 2 4v11h-4zM18 24V13l2-4 2 4v11h-4z" stroke={p} strokeWidth="1.7" fill="none" />
        <path d="M10 20h4M18 20h4" stroke={s} strokeWidth="1.5" />
      </>
    ),
  },
  {
    id: "AMMO_SNIPER_ROUNDS",
    label: "Heavy Firearm Rounds",
    category: "Items & Equipment",
    ownerOrGroup: "Ammunition",
    defaultTone: "emerald",
    render: (p, s) => (
      <>
        <path d="M10 25V12l2-6 2 6v13h-4zM18 25V12l2-6 2 6v13h-4z" stroke={p} strokeWidth="1.7" fill="none" />
        <path d="M10 18h4M18 18h4" stroke={s} strokeWidth="1.8" />
      </>
    ),
  },
  {
    id: "SPIRITUAL_PURIFICATION",
    label: "Spiritual Purification",
    category: "Items & Equipment",
    ownerOrGroup: "Shop Services",
    defaultTone: "teal",
    render: (p, s) => (
      <>
        <path d="M16 5c4 5 7 9 7 13a7 7 0 0 1-14 0c0-4 3-8 7-13z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 12v8M12 16h8" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "ETHER_INFUSION",
    label: "Ether Infusion",
    category: "Items & Equipment",
    ownerOrGroup: "Shop Services",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <circle cx="16" cy="16" r="9" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 9l4 7-4 7-4-7z" stroke={s} strokeWidth="1.6" fill="none" />
      </>
    ),
  },
  {
    id: "FULL_RESTORATION",
    label: "Full Restoration",
    category: "Items & Equipment",
    ownerOrGroup: "Shop Services",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <path d="M16 5l9 4v7c0 5.5-3.8 9.8-9 11.5C10.8 25.8 7 21.5 7 16V9l9-4z" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M16 10v10M11 15h10" stroke={s} strokeWidth="2.2" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "SECTOR_RUMOR",
    label: "Sector Rumor",
    category: "Items & Equipment",
    ownerOrGroup: "Shop Services",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <path d="M6 8h20v12H13l-5 4v-4H6V8z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <circle cx="12" cy="14" r="1.4" fill={s} />
        <circle cx="16" cy="14" r="1.4" fill={s} />
        <circle cx="20" cy="14" r="1.4" fill={s} />
      </>
    ),
  },
  {
    id: "TARGET_DOSSIER",
    label: "Target Dossier",
    category: "Items & Equipment",
    ownerOrGroup: "Shop Services",
    defaultTone: "amber",
    render: (p, s) => (
      <>
        <path d="M6 9h7l2 3h11v13H6V9z" stroke={p} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <circle cx="16" cy="18" r="3" stroke={s} strokeWidth="1.5" fill="none" />
      </>
    ),
  },
  {
    id: "DISGUISE_SWAP",
    label: "Disguise Swap",
    category: "Items & Equipment",
    ownerOrGroup: "Shop Services",
    defaultTone: "violet",
    render: (p, s) => (
      <>
        <path d="M7 11c0-2 3-4 6-4v9c0 3-2 5-3 6-1-1-3-3-3-6v-5z" stroke={p} strokeWidth="1.7" fill="none" />
        <path d="M19 11c0-2 3-4 6-4v9c0 3-2 5-3 6-1-1-3-3-3-6v-5z" stroke={s} strokeWidth="1.7" fill="none" />
      </>
    ),
  },
  {
    id: "CHURCH_BLESSING",
    label: "Church Protective Blessing",
    category: "Items & Equipment",
    ownerOrGroup: "Shop Services",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <path d="M16 5v22M9 12h14" stroke={p} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="16" cy="16" r="10.5" stroke={s} strokeWidth="1.4" fill="none" />
      </>
    ),
  },
  {
    id: "FREE_BLACK_KEYS",
    label: "Church Black Keys Restock",
    category: "Items & Equipment",
    ownerOrGroup: "Shop Services",
    defaultTone: "slate",
    render: (p, s) => (
      <>
        <path d="M16 5v10M11 10h10" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M9 25L23 15M15 26L25 19" stroke={p} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "BOUNDED_KIT_LV2",
    label: "Bounded Field Kit Lv.2",
    category: "Items & Equipment",
    ownerOrGroup: "Bounded Kits",
    defaultTone: "teal",
    render: (p, s) => (
      <>
        <polygon points="16,5 25,10.5 25,21.5 16,27 7,21.5 7,10.5" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M13 13v6M19 13v6" stroke={s} strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "BOUNDED_KIT_LV3",
    label: "Bounded Field Kit Lv.3",
    category: "Items & Equipment",
    ownerOrGroup: "Bounded Kits",
    defaultTone: "azure",
    render: (p, s) => (
      <>
        <polygon points="16,5 25,10.5 25,21.5 16,27 7,21.5 7,10.5" stroke={p} strokeWidth="1.8" fill="none" />
        <path d="M11.5 13v6M16 13v6M20.5 13v6" stroke={s} strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: "BOUNDED_KIT_LV4",
    label: "Bounded Field Kit Lv.4",
    category: "Items & Equipment",
    ownerOrGroup: "Bounded Kits",
    defaultTone: "gold",
    render: (p, s) => (
      <>
        <polygon points="16,4 26,10 26,22 16,28 6,22 6,10" stroke={p} strokeWidth="1.8" fill="none" />
        <polygon points="16,9 21,12.5 21,19.5 16,23 11,19.5 11,12.5" stroke={s} strokeWidth="1.6" fill="none" />
        <circle cx="16" cy="16" r="2" fill={p} />
      </>
    ),
  },
];

const ALL_SKILL_ICONS: SkillIconDefinition[] = [
  ...MASTER_ICONS,
  ...SERVANT_ICONS,
  ...CORE_AND_INVESTIGATION_ICONS,
  ...ITEM_AND_EQUIPMENT_ICONS,
];

const SKILL_ICON_MAP = new Map<string, SkillIconDefinition>(
  ALL_SKILL_ICONS.map((entry) => [entry.id, entry]),
);

export const SKILL_ICON_REGISTRY: ReadonlyArray<SkillIconRegistryEntry> = ALL_SKILL_ICONS.map(
  ({ id, label, category, ownerOrGroup, defaultTone }) => ({
    id,
    label,
    category,
    ownerOrGroup,
    defaultTone,
  }),
);

export function hasSkillIcon(iconId: string): boolean {
  return SKILL_ICON_MAP.has(iconId);
}

export interface SkillIconProps {
  iconId: string;
  size?: number;
  className?: string;
  tone?: SkillIconTone;
}

export function SkillIcon({ iconId, size = 24, className = "", tone }: SkillIconProps) {
  const def = SKILL_ICON_MAP.get(iconId);
  const resolvedTone = tone ?? def?.defaultTone ?? "gold";
  const palette = TONE_PALETTES[resolvedTone];

  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      data-icon-id={iconId}
      className={`shrink-0 ${className}`.trim()}
    >
      <circle
        cx="16"
        cy="16"
        r="14.5"
        stroke={palette.secondary}
        strokeOpacity="0.24"
        strokeWidth="1"
      />
      {def ? (
        def.render(palette.primary, palette.secondary)
      ) : (
        <>
          <polygon
            points="16,5 25,16 16,27 7,16"
            stroke={palette.primary}
            strokeWidth="1.7"
            fill="none"
          />
          <circle cx="16" cy="16" r="2.5" fill={palette.secondary} />
        </>
      )}
    </svg>
  );
}

export interface SkillIconTileProps {
  iconId: string;
  label?: string;
  hotkey?: string;
  cooldownTurns?: number;
  maxCooldownTurns?: number;
  disabled?: boolean;
  lockedReason?: string;
  sealed?: boolean;
  silenced?: boolean;
  active?: boolean;
  size?: "sm" | "md" | "lg";
  tone?: SkillIconTone;
  onClick?: () => void;
  className?: string;
}

const TILE_SIZE_CLASSES: Record<"sm" | "md" | "lg", { box: string; icon: number; badge: string }> = {
  sm: { box: "h-10 w-10 rounded-lg", icon: 22, badge: "text-[9px] px-1" },
  md: { box: "h-12 w-12 rounded-xl", icon: 28, badge: "text-[10px] px-1" },
  lg: { box: "h-14 w-14 rounded-xl", icon: 34, badge: "text-[11px] px-1.5" },
};

export function SkillIconTile({
  iconId,
  label,
  hotkey,
  cooldownTurns = 0,
  maxCooldownTurns,
  disabled = false,
  lockedReason,
  sealed = false,
  silenced = false,
  active = false,
  size = "md",
  tone,
  onClick,
  className = "",
}: SkillIconTileProps) {
  const def = SKILL_ICON_MAP.get(iconId);
  const resolvedTone = tone ?? def?.defaultTone ?? "gold";
  const palette = TONE_PALETTES[resolvedTone];
  const metrics = TILE_SIZE_CLASSES[size];
  const isLocked = Boolean(lockedReason) || disabled;
  const hasCooldown = cooldownTurns > 0;
  const denom = maxCooldownTurns && maxCooldownTurns > 0 ? maxCooldownTurns : Math.max(1, cooldownTurns);
  const cdRatio = hasCooldown ? Math.min(1, Math.max(0, cooldownTurns / denom)) : 0;
  const cdDeg = Math.round(cdRatio * 360);

  const titleText = [
    label ?? def?.label ?? iconId,
    hotkey ? `[${hotkey}]` : null,
    hasCooldown ? `Cooldown: ${cooldownTurns}t` : null,
    sealed ? "Sealed" : null,
    silenced ? "Silenced" : null,
    lockedReason ?? null,
  ]
    .filter(Boolean)
    .join(" · ");

  const content = (
    <div
      title={titleText}
      style={
        active
          ? { boxShadow: `0 0 14px ${palette.glow}` }
          : undefined
      }
      className={`relative flex items-center justify-center border bg-[#0e131d]/95 transition ${metrics.box} ${
        active
          ? `${palette.border} ring-2 ring-[#facc15]/60`
          : isLocked || sealed || silenced
            ? "border-white/15 opacity-75"
            : `${palette.border} hover:border-[#facc15]`
      } ${className}`.trim()}
    >
      <SkillIcon
        iconId={iconId}
        size={metrics.icon}
        tone={resolvedTone}
        className={hasCooldown || isLocked || sealed || silenced ? "opacity-45" : ""}
      />

      {/* Radial / Conic Cooldown Sweep */}
      {hasCooldown ? (
        <div
          aria-label={`Cooldown ${cooldownTurns} turns`}
          style={{
            background: `conic-gradient(rgba(7, 10, 16, 0.84) ${cdDeg}deg, rgba(7, 10, 16, 0.22) ${cdDeg}deg)`,
          }}
          className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[inherit]"
        >
          <span className="rounded bg-black/80 px-1.5 py-0.5 font-mono text-xs font-extrabold text-[#facc15] shadow">
            {cooldownTurns}t
          </span>
        </div>
      ) : null}

      {/* Sealed Overlay */}
      {sealed ? (
        <span
          title="Sealed"
          className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[inherit] bg-rose-950/55"
        >
          <svg viewBox="0 0 24 24" width={18} height={18} fill="none" aria-hidden="true">
            <path d="M5 5l14 14M19 5L5 19" stroke="#fb7185" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="12" cy="12" r="9" stroke="#e11d48" strokeWidth="1.5" strokeDasharray="3 2" />
          </svg>
        </span>
      ) : null}

      {/* Silenced Overlay */}
      {silenced && !sealed ? (
        <span
          title="Silenced"
          className="pointer-events-none absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-violet-950/90 ring-1 ring-violet-400/70"
        >
          <svg viewBox="0 0 16 16" width={11} height={11} fill="none" aria-hidden="true">
            <path d="M3 13L13 3" stroke="#c084fc" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="8" cy="8" r="4" stroke="#a855f7" strokeWidth="1.3" />
          </svg>
        </span>
      ) : null}

      {/* Locked Overlay */}
      {isLocked && !sealed ? (
        <span
          title={lockedReason ?? "Locked"}
          className="pointer-events-none absolute top-0.5 left-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/85 ring-1 ring-amber-400/60"
        >
          <svg viewBox="0 0 16 16" width={10} height={10} fill="none" aria-hidden="true">
            <rect x="3.5" y="7" width="9" height="6.5" rx="1.2" stroke="#fbbf24" strokeWidth="1.4" />
            <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="#fbbf24" strokeWidth="1.4" />
          </svg>
        </span>
      ) : null}

      {/* Crisp Hotkey Badge */}
      {hotkey ? (
        <span
          className={`pointer-events-none absolute -right-1 -bottom-1 rounded border border-[#c8aa6e]/60 bg-[#0b0e14] font-mono font-bold leading-tight text-[#f4ecd8] shadow ${metrics.badge}`}
        >
          {hotkey}
        </span>
      ) : null}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || sealed || silenced || hasCooldown}
        aria-label={titleText}
        className="inline-flex cursor-pointer focus:outline-none disabled:cursor-not-allowed"
      >
        {content}
      </button>
    );
  }

  return content;
}
