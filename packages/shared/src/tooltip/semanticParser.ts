import type { SemanticTokenType } from "../types/characters.js";

export interface SemanticStyleMeta {
  label: string;
  hex: string;
  bgHex: string;
}

export const SEMANTIC_COLORS: Record<SemanticTokenType, SemanticStyleMeta> = {
  phys: { label: "Physical", hex: "#F97316", bgHex: "rgba(249, 115, 22, 0.14)" },
  mag: { label: "Magical", hex: "#3B82F6", bgHex: "rgba(59, 130, 246, 0.14)" },
  prec: { label: "Precision/AGI", hex: "#EAB308", bgHex: "rgba(234, 179, 8, 0.14)" },
  hp: { label: "HP/Healing", hex: "#22C55E", bgHex: "rgba(34, 197, 94, 0.14)" },
  int: { label: "INT/Notebook", hex: "#8B5CF6", bgHex: "rgba(139, 92, 246, 0.14)" },
  cc: { label: "CC", hex: "#D946EF", bgHex: "rgba(217, 70, 239, 0.15)" },
  buff: { label: "BUFF", hex: "#10B981", bgHex: "rgba(16, 185, 129, 0.15)" },
  debuff: { label: "DEBUFF", hex: "#EF4444", bgHex: "rgba(239, 68, 68, 0.15)" },
  shield: { label: "SHIELD", hex: "#38BDF8", bgHex: "rgba(56, 189, 248, 0.15)" },
  util: { label: "UTILITY", hex: "#14B8A6", bgHex: "rgba(20, 184, 166, 0.15)" },
  cost: { label: "COST/AMMO", hex: "#F59E0B", bgHex: "rgba(245, 158, 11, 0.15)" },
  np: { label: "NOBLE PHANTASM", hex: "#FACC15", bgHex: "rgba(250, 204, 21, 0.16)" },
};

export interface SemanticSegment {
  text: string;
  token?: SemanticTokenType;
}

const VALID_TOKENS = new Set<string>(Object.keys(SEMANTIC_COLORS));
const TOKEN_PATTERN = /\{\{([a-z]+):([^}]+)\}\}/g;

export function parseSemanticText(input: string): SemanticSegment[] {
  if (!input) return [];

  const segments: SemanticSegment[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(TOKEN_PATTERN)) {
    const fullMatch = match[0];
    const tokenName = match[1];
    const innerText = match[2];
    const startIndex = match.index ?? 0;

    if (startIndex > lastIndex) {
      segments.push({ text: input.slice(lastIndex, startIndex) });
    }

    if (VALID_TOKENS.has(tokenName)) {
      segments.push({
        text: innerText,
        token: tokenName as SemanticTokenType,
      });
    } else {
      segments.push({ text: fullMatch });
    }

    lastIndex = startIndex + fullMatch.length;
  }

  if (lastIndex < input.length) {
    segments.push({ text: input.slice(lastIndex) });
  }

  return segments;
}
