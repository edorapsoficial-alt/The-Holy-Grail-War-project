import { getBuildingAt } from "../data/maps/mvpSector.js";
import type { GridCoord, SectorMapData } from "../types/map.js";

export const CHAT_SPEECH_RADIUS = 3;
export const CHAT_WHISPER_RADIUS = 2;
export const CHAT_MAX_LENGTH = 240;

export type ChatMode = "SPEECH" | "WHISPER";

export interface ProximityChatMessage {
  id: string;
  mode: ChatMode;
  text: string;
  senderLabel: string;
  isSelf: boolean;
  timestamp: number;
  clockText: string;
  distanceTiles: number;
}

/**
 * Parses outgoing chat input:
 * - Text wrapped in parentheses `(...)` becomes a 2-tile WHISPER
 * - Plain text becomes a 3-tile SPEECH message
 */
export function parseChatInput(
  rawText: string,
): { mode: ChatMode; cleanText: string; radius: number } | null {
  const trimmed = rawText.trim().slice(0, CHAT_MAX_LENGTH);
  if (!trimmed) return null;

  if (trimmed.startsWith("(") && trimmed.endsWith(")") && trimmed.length >= 3) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return null;
    return {
      mode: "WHISPER",
      cleanText: inner,
      radius: CHAT_WHISPER_RADIUS,
    };
  }

  return {
    mode: "SPEECH",
    cleanText: trimmed,
    radius: CHAT_SPEECH_RADIUS,
  };
}

/** Computes 2D tile distance between sender and listener on the city grid. */
export function getChatDistanceTiles(a: GridCoord, b: GridCoord): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Checks whether listener is within the active Speech (3t) or Whisper (2t) radius.
 * When `map` is provided, indoor conversations (z < 2 inside a building) are isolated
 * to the same building and height layer so speech does not leak outside or across floors.
 */
export function canHearChat(
  senderPos: GridCoord,
  listenerPos: GridCoord,
  radius: number,
  map?: SectorMapData,
): boolean {
  if (senderPos.z === -1 || listenerPos.z === -1) {
    if (senderPos.z !== listenerPos.z) return false;
  }

  if (getChatDistanceTiles(senderPos, listenerPos) > radius) {
    return false;
  }

  if (map) {
    const senderBuilding =
      senderPos.z >= 0 && senderPos.z < 2
        ? getBuildingAt(map, senderPos.x, senderPos.y)
        : undefined;
    const listenerBuilding =
      listenerPos.z >= 0 && listenerPos.z < 2
        ? getBuildingAt(map, listenerPos.x, listenerPos.y)
        : undefined;

    if (senderBuilding || listenerBuilding) {
      if (senderBuilding?.id !== listenerBuilding?.id) {
        return false;
      }
      if (senderPos.z !== listenerPos.z) {
        return false;
      }
    }
  }

  return true;
}
