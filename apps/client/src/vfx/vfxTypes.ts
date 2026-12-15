import type { GridCoord, PhaseLogEntry } from "@hgw/shared";
import type { SfxCueKind } from "../audio/soundEngine.js";

export type VfxEffectKind =
  | "excalibur_beam"
  | "gate_of_babylon"
  | "enkidu_chains"
  | "strike_air"
  | "origin_bullet"
  | "explosive_blast"
  | "jewel_burst"
  | "gordius_wheel"
  | "ccc_glitch"
  | "bounded_field_pulse"
  | "basic_slash"
  | "disguise_swap";

export interface VfxTriggerRequest {
  id: string;
  kind: VfxEffectKind;
  origin: GridCoord;
  target?: GridCoord;
  label?: string;
  createdAt: number;
}

export type FloatingPopupKind =
  | "damage"
  | "crit"
  | "shield"
  | "heal"
  | "status"
  | "mana";

export interface FloatingPopupSpec {
  id: string;
  pos: GridCoord;
  text: string;
  kind: FloatingPopupKind;
  createdAt: number;
}

export interface VfxPresetMetadata {
  kind: VfxEffectKind;
  displayName: string;
  durationMs: number;
  primaryColor: number;
  secondaryColor: number;
  accentColor: number;
  sfxCue: SfxCueKind;
  requiresTarget: boolean;
}

export type ResolutionEventInput =
  | PhaseLogEntry
  | string
  | {
      summary?: string;
      details?: string[];
      detailText?: string;
      text?: string;
      origin?: GridCoord;
      target?: GridCoord;
    };

export interface ExtractedVfxBundle {
  effects: VfxTriggerRequest[];
  popups: FloatingPopupSpec[];
  sfxCues: SfxCueKind[];
}
