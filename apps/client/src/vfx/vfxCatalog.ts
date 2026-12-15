import type { GridCoord, HeightLayer } from "@hgw/shared";
import type { CharacterSfxKind, SfxCueKind } from "../audio/soundEngine.js";
import type {
  ExtractedVfxBundle,
  FloatingPopupKind,
  FloatingPopupSpec,
  ResolutionEventInput,
  VfxEffectKind,
  VfxPresetMetadata,
  VfxTriggerRequest,
} from "./vfxTypes.js";

export const VFX_PRESET_CATALOG: Record<VfxEffectKind, VfxPresetMetadata> = {
  excalibur_beam: {
    kind: "excalibur_beam",
    displayName: "Excalibur Beam",
    durationMs: 1100,
    primaryColor: 0xfde047,
    secondaryColor: 0xfef9c3,
    accentColor: 0x38bdf8,
    sfxCue: "servant_artoria",
    requiresTarget: true,
  },
  gate_of_babylon: {
    kind: "gate_of_babylon",
    displayName: "Gate of Babylon",
    durationMs: 1050,
    primaryColor: 0xf59e0b,
    secondaryColor: 0xfef08a,
    accentColor: 0xd97706,
    sfxCue: "servant_gilgamesh",
    requiresTarget: true,
  },
  enkidu_chains: {
    kind: "enkidu_chains",
    displayName: "Enkidu Chains",
    durationMs: 950,
    primaryColor: 0xfbbf24,
    secondaryColor: 0x94a3b8,
    accentColor: 0xfef08a,
    sfxCue: "servant_gilgamesh",
    requiresTarget: true,
  },
  strike_air: {
    kind: "strike_air",
    displayName: "Strike Air",
    durationMs: 650,
    primaryColor: 0x38bdf8,
    secondaryColor: 0xe0f2fe,
    accentColor: 0x7dd3fc,
    sfxCue: "servant_artoria",
    requiresTarget: true,
  },
  origin_bullet: {
    kind: "origin_bullet",
    displayName: "Origin Bullet",
    durationMs: 550,
    primaryColor: 0xef4444,
    secondaryColor: 0xfca5a5,
    accentColor: 0xf59e0b,
    sfxCue: "master_kiritsugu",
    requiresTarget: true,
  },
  explosive_blast: {
    kind: "explosive_blast",
    displayName: "Explosive Blast",
    durationMs: 850,
    primaryColor: 0xf97316,
    secondaryColor: 0xfef08a,
    accentColor: 0xdc2626,
    sfxCue: "impact",
    requiresTarget: false,
  },
  jewel_burst: {
    kind: "jewel_burst",
    displayName: "Jewel Burst",
    durationMs: 750,
    primaryColor: 0xec4899,
    secondaryColor: 0x67e8f9,
    accentColor: 0xa855f7,
    sfxCue: "master_tokiomi",
    requiresTarget: true,
  },
  gordius_wheel: {
    kind: "gordius_wheel",
    displayName: "Gordius Wheel",
    durationMs: 950,
    primaryColor: 0x60a5fa,
    secondaryColor: 0xfacc15,
    accentColor: 0xe0f2fe,
    sfxCue: "servant_iskandar",
    requiresTarget: true,
  },
  ccc_glitch: {
    kind: "ccc_glitch",
    displayName: "C.C.C. Glitch",
    durationMs: 900,
    primaryColor: 0xd946ef,
    secondaryColor: 0x22d3ee,
    accentColor: 0xf43f5e,
    sfxCue: "servant_bb",
    requiresTarget: false,
  },
  bounded_field_pulse: {
    kind: "bounded_field_pulse",
    displayName: "Bounded Field Pulse",
    durationMs: 900,
    primaryColor: 0x10b981,
    secondaryColor: 0x6ee7b7,
    accentColor: 0x34d399,
    sfxCue: "shield",
    requiresTarget: false,
  },
  basic_slash: {
    kind: "basic_slash",
    displayName: "Basic Slash",
    durationMs: 450,
    primaryColor: 0xf8fafc,
    secondaryColor: 0x94a3b8,
    accentColor: 0xfbbf24,
    sfxCue: "hit",
    requiresTarget: true,
  },
  disguise_swap: {
    kind: "disguise_swap",
    displayName: "Disguise Swap",
    durationMs: 800,
    primaryColor: 0x8b5cf6,
    secondaryColor: 0xc4b5fd,
    accentColor: 0x38bdf8,
    sfxCue: "disguise_swap",
    requiresTarget: false,
  },
};

export const ALL_VFX_EFFECT_KINDS = Object.keys(
  VFX_PRESET_CATALOG,
) as VfxEffectKind[];

export function formatPopupText(
  kind: FloatingPopupKind,
  valueOrLabel: number | string,
): string {
  if (kind === "status") {
    return String(valueOrLabel).trim().toUpperCase();
  }
  if (typeof valueOrLabel === "string") {
    return valueOrLabel.trim();
  }
  const amount = Math.round(Math.abs(valueOrLabel));
  switch (kind) {
    case "damage":
      return `-${amount}`;
    case "crit":
      return `CRIT -${amount}`;
    case "shield":
      return `+${amount} SHIELD`;
    case "heal":
      return `+${amount} HP`;
    case "mana":
      return valueOrLabel < 0 ? `-${amount} MP` : `+${amount} MP`;
  }
}

interface EffectMatcher {
  kind: VfxEffectKind;
  pattern: RegExp;
  label?: string;
}

const EFFECT_MATCHERS: EffectMatcher[] = [
  { kind: "excalibur_beam", pattern: /\bexcalibur\b/i, label: "EXCALIBUR" },
  { kind: "gate_of_babylon", pattern: /\bgate of babylon\b|\bbabylon\b/i, label: "GATE OF BABYLON" },
  { kind: "enkidu_chains", pattern: /\benkidu\b/i, label: "ENKIDU" },
  { kind: "strike_air", pattern: /\bstrike air\b|\binvisible air\b/i, label: "STRIKE AIR" },
  { kind: "origin_bullet", pattern: /\borigin bullet\b/i, label: "ORIGIN BULLET" },
  { kind: "gordius_wheel", pattern: /\bgordius\b|\bchariot\b/i, label: "GORDIUS WHEEL" },
  { kind: "ccc_glitch", pattern: /\bccc\b|\bcursed cutting crater\b/i, label: "C.C.C." },
  {
    kind: "explosive_blast",
    pattern: /\bexplosive\b|\bc4\b|\bgrenade\b|\bdetonat\w*\b|\bblast\b|\blandmine\b/i,
    label: "BLAST",
  },
  { kind: "jewel_burst", pattern: /\bjewel\b|\bgandr\b/i, label: "JEWEL" },
  { kind: "bounded_field_pulse", pattern: /\bbounded field\b|\bterritory\b/i, label: "BOUNDED FIELD" },
  { kind: "disguise_swap", pattern: /\bdisguise\b|\bimpersonat\w*\b/i, label: "DISGUISE" },
  {
    kind: "basic_slash",
    pattern: /\bslash\b|\bcrushing blow\b|\bmelee\b|\bstruck\b|\battack(?:ed)?\b|\bhit\b/i,
  },
];

const STATUS_PATTERN =
  /\b(STUNNED|ROOTED|BOUND|BURNING|POISONED|SILENCED|SEALED|DETECTED|DISGUISED)\b/i;

const CHARACTER_SKILL_SFX_MATCHERS: ReadonlyArray<{
  cue: CharacterSfxKind;
  pattern: RegExp;
}> = [
  { cue: "master_kiritsugu", pattern: /\bkiritsugu\b|\bcontender\b|\btime alter\b/i },
  { cue: "master_kirei", pattern: /\bkirei\b|\bblack keys?\b|\bbajiquan\b/i },
  { cue: "master_tokiomi", pattern: /\btokiomi\b|\bmana jewel\b/i },
  { cue: "master_kayneth", pattern: /\bkayneth\b|\bvolumen\b|\bhydrargyrum\b/i },
  { cue: "master_waver", pattern: /\bwaver\b|\bclock tower\b/i },
  { cue: "master_kariya", pattern: /\bkariya\b|\bcrest worm\b/i },
  { cue: "master_ryuunosuke", pattern: /\bryuu?nosuke\b/i },
  { cue: "servant_artoria", pattern: /\bartoria\b|\bsaber\b|\bavalon\b/i },
  { cue: "servant_gilgamesh", pattern: /\bgilgamesh\b|\bea\b|\benuma elish\b/i },
  { cue: "servant_diarmuid", pattern: /\bdiarmuid\b|\bgae dearg\b|\bgae buidhe\b/i },
  { cue: "servant_iskandar", pattern: /\biskandar\b|\bionioi hetairoi\b/i },
  { cue: "servant_gilles", pattern: /\bgilles\b|\bprelati\b/i },
  { cue: "servant_hassan", pattern: /\bhassan\b|\bzabaniya\b/i },
  { cue: "servant_lancelot", pattern: /\blancelot\b|\barondight\b|\bknight of owner\b/i },
  { cue: "servant_bb", pattern: /\bb\.?b\.?\b|\bmoon cell\b/i },
];

function parseCoordsFromLine(line: string): GridCoord[] {
  const results: GridCoord[] = [];
  const regex = /\((\d+)\s*,\s*(\d+)(?:\s*,\s*z\s*=\s*(-?1|0|1|2))?\)/gi;
  let match: RegExpExecArray | null = regex.exec(line);
  while (match !== null) {
    const x = Number(match[1]);
    const y = Number(match[2]);
    const rawZ = match[3] !== undefined ? Number(match[3]) : 0;
    const z: HeightLayer =
      rawZ === -1 || rawZ === 0 || rawZ === 1 || rawZ === 2 ? rawZ : 0;
    results.push({ x, y, z });
    match = regex.exec(line);
  }
  return results;
}

interface NormalizedLine {
  text: string;
  origin?: GridCoord;
  target?: GridCoord;
}

function normalizeEventLines(events: readonly ResolutionEventInput[]): NormalizedLine[] {
  const lines: NormalizedLine[] = [];
  for (const ev of events) {
    if (typeof ev === "string") {
      if (ev.trim().length > 0) lines.push({ text: ev });
      continue;
    }
    const origin = "origin" in ev ? ev.origin : undefined;
    const target = "target" in ev ? ev.target : undefined;

    if ("details" in ev && Array.isArray(ev.details) && ev.details.length > 0) {
      for (const detail of ev.details) {
        if (detail.trim().length > 0) {
          lines.push({ text: detail, origin, target });
        }
      }
      continue;
    }

    const candidate =
      ("detailText" in ev && ev.detailText) ||
      ("text" in ev && ev.text) ||
      ("summary" in ev && ev.summary) ||
      "";
    if (candidate.trim().length > 0) {
      lines.push({ text: candidate, origin, target });
    }
  }
  return lines;
}

function pushUniqueSfx(list: SfxCueKind[], cue: SfxCueKind): void {
  if (!list.includes(cue)) {
    list.push(cue);
  }
}

export function extractVfxFromResolutionEvents(
  events: readonly ResolutionEventInput[],
  fallbackOrigin: GridCoord,
  fallbackTarget?: GridCoord,
  now = Date.now(),
): ExtractedVfxBundle {
  const effects: VfxTriggerRequest[] = [];
  const popups: FloatingPopupSpec[] = [];
  const sfxCues: SfxCueKind[] = [];

  const lines = normalizeEventLines(events);
  let seq = 0;

  for (const item of lines) {
    const line = item.text;
    const parsedCoords = parseCoordsFromLine(line);
    const origin = item.origin ?? parsedCoords[0] ?? fallbackOrigin;
    const target =
      item.target ??
      (parsedCoords.length > 1 ? parsedCoords[1] : undefined) ??
      fallbackTarget ??
      parsedCoords[0];
    const popupPos = target ?? origin;

    let matchedEffect: EffectMatcher | null = null;
    for (const matcher of EFFECT_MATCHERS) {
      if (matcher.pattern.test(line)) {
        matchedEffect = matcher;
        break;
      }
    }

    if (matchedEffect) {
      const preset = VFX_PRESET_CATALOG[matchedEffect.kind];
      seq += 1;
      effects.push({
        id: `vfx_${now}_${seq}_${matchedEffect.kind}`,
        kind: matchedEffect.kind,
        origin,
        target: preset.requiresTarget ? (target ?? origin) : target,
        label: matchedEffect.label,
        createdAt: now,
      });
      pushUniqueSfx(sfxCues, preset.sfxCue);
    }

    const isCrit = /\bcrit(?:ical)?\b/i.test(line);
    const dmgMatch =
      line.match(/(\d+)\s*(?:dmg|damage)\b/i) ??
      line.match(/(?:dealt|took|suffers?|hit for)\s*(\d+)\b/i);
    if (dmgMatch) {
      const amount = Number(dmgMatch[1]);
      if (amount > 0) {
        seq += 1;
        const popupKind: FloatingPopupKind = isCrit ? "crit" : "damage";
        popups.push({
          id: `popup_${now}_${seq}_${popupKind}`,
          pos: popupPos,
          text: formatPopupText(popupKind, amount),
          kind: popupKind,
          createdAt: now,
        });
        if (isCrit) {
          pushUniqueSfx(sfxCues, "crit");
          pushUniqueSfx(sfxCues, "crit_hit");
        } else {
          pushUniqueSfx(sfxCues, "heavy_impact");
        }
      }
    } else if (isCrit) {
      pushUniqueSfx(sfxCues, "crit");
    }

    const shieldMatch =
      line.match(/(?:shield|volumen|absorbed)\s*\+?(\d+)/i) ??
      line.match(/\+(\d+)\s*shield\b/i);
    if (shieldMatch) {
      const amount = Number(shieldMatch[1]);
      if (amount > 0) {
        seq += 1;
        popups.push({
          id: `popup_${now}_${seq}_shield`,
          pos: origin,
          text: formatPopupText("shield", amount),
          kind: "shield",
          createdAt: now,
        });
        pushUniqueSfx(sfxCues, "shield");
        pushUniqueSfx(sfxCues, "heal_buff");
      }
    }

    const healMatch =
      line.match(/(?:heal(?:ed)?|recover(?:ed)?|restor(?:ed)?)\s*\+?(\d+)\s*(?:hp)?/i) ??
      line.match(/\+(\d+)\s*hp\b/i);
    if (healMatch) {
      const amount = Number(healMatch[1]);
      if (amount > 0) {
        seq += 1;
        popups.push({
          id: `popup_${now}_${seq}_heal`,
          pos: origin,
          text: formatPopupText("heal", amount),
          kind: "heal",
          createdAt: now,
        });
        pushUniqueSfx(sfxCues, "heal");
        pushUniqueSfx(sfxCues, "heal_buff");
      }
    }

    const manaDrainMatch = line.match(/(?:drained|lost)\s*(\d+)\s*(?:mana|mp)\b/i);
    const manaGainMatch = line.match(/(?:gained|restored|\+)\s*(\d+)\s*(?:mana|mp)\b/i);
    if (manaDrainMatch) {
      const amount = Number(manaDrainMatch[1]);
      if (amount > 0) {
        seq += 1;
        popups.push({
          id: `popup_${now}_${seq}_mana`,
          pos: popupPos,
          text: formatPopupText("mana", -amount),
          kind: "mana",
          createdAt: now,
        });
        pushUniqueSfx(sfxCues, "spell_cast");
      }
    } else if (manaGainMatch) {
      const amount = Number(manaGainMatch[1]);
      if (amount > 0) {
        seq += 1;
        popups.push({
          id: `popup_${now}_${seq}_mana`,
          pos: origin,
          text: formatPopupText("mana", amount),
          kind: "mana",
          createdAt: now,
        });
        pushUniqueSfx(sfxCues, "spell_cast");
      }
    }

    const statusMatch = line.match(STATUS_PATTERN);
    if (statusMatch) {
      seq += 1;
      popups.push({
        id: `popup_${now}_${seq}_status`,
        pos: popupPos,
        text: formatPopupText("status", statusMatch[1].toUpperCase()),
        kind: "status",
        createdAt: now,
      });
      pushUniqueSfx(sfxCues, "status");
    }

    for (const charMatcher of CHARACTER_SKILL_SFX_MATCHERS) {
      if (charMatcher.pattern.test(line)) {
        pushUniqueSfx(sfxCues, charMatcher.cue);
      }
    }
  }

  return { effects, popups, sfxCues };
}
