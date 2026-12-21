export type RankLetter =
  | "E-"
  | "E"
  | "E+"
  | "D-"
  | "D"
  | "D+"
  | "C-"
  | "C"
  | "C+"
  | "B-"
  | "B"
  | "B+"
  | "A-"
  | "A"
  | "A+"
  | "S-"
  | "S"
  | "S+";

export type SemanticTokenType =
  | "phys"
  | "mag"
  | "prec"
  | "hp"
  | "int"
  | "cc"
  | "buff"
  | "debuff"
  | "shield"
  | "util"
  | "cost"
  | "np";

export interface MasterStats {
  str: number;
  agi: number;
  mc: number;
  end: number;
  int: number;
  aim: number;
}

export interface ServantStats {
  str: number;
  end: number;
  agi: number;
  mana: number;
  lck: number;
  aim: number;
}

export interface MasterPassiveFlags {
  kireiScaling?: boolean;
  waverNotebookBonus?: number;
  waverBreachBonus?: number;
  startingMoneyMultiplier?: number;
  immuneToMagicSensors?: boolean;
  crestWormsHpToMana?: boolean;
}

export type SkillSlot =
  | "PASSIVE"
  | "BASIC"
  | "SKILL_1"
  | "SKILL_2"
  | "SKILL_3"
  | "SKILL_4"
  | "NP";

export interface SkillDefinition {
  slot: SkillSlot;
  name: string;
  range: string;
  area: string;
  damageText: string;
  cost: string;
  cooldown: string;
  tags: SemanticTokenType[];
  description: string;
}

export interface MasterDefinition {
  id: string;
  setId: string;
  title: string;
  canonName: string;
  role: string;
  stats: MasterStats;
  passiveFlags?: MasterPassiveFlags;
  startingGear: string;
  passive: SkillDefinition;
  skills: [SkillDefinition, SkillDefinition, SkillDefinition, SkillDefinition];
}

export type ServantClass =
  | "SABER"
  | "LANCER"
  | "ARCHER"
  | "RIDER"
  | "CASTER"
  | "ASSASSIN"
  | "BERSERKER"
  | "EXTRA";

export interface ServantDefinition {
  id: string;
  setId: string;
  servantClass: ServantClass;
  trueName: string;
  style: string;
  stats: ServantStats;
  mov: number;
  movDismounted?: number;
  range: number;
  tetherRange: number;
  basicAttackText: string;
  passive: SkillDefinition;
  skills: [SkillDefinition, SkillDefinition, SkillDefinition, SkillDefinition];
  noblePhantasm: SkillDefinition;
}

export interface MasterDerivedStatus {
  hpMax: number;
  manaMax: number;
  staminaMax: number;
  /** Tactical combat movement budget (tiles/turn). */
  mov: number;
  /** Tactical combat sprint budget (tiles/turn). */
  combatSprintMov: number;
  /** Out-of-combat exploration movement budget (tiles/turn). */
  explorationMov: number;
  /** Out-of-combat exploration sprint budget (tiles/turn). */
  explorationSprintMov: number;
  hitMelee: number;
  hitRanged: number;
  dodge: number;
  endDamageReduction: number;
  notebookSpeed: number;
  basicAttackDamage: number;
  poolTotal: number;
}

export interface ServantDerivedStatus {
  hpMax: number;
  manaMax: number;
  /** Tactical combat movement budget (tiles/turn). */
  mov: number;
  /** Out-of-combat exploration movement budget (2x combat MOV, within Tether Range). */
  explorationMov: number;
  range: number;
  tetherRange: number;
  hitMelee: number;
  hitRanged: number;
  dodge: number;
  critAndCcResist: number;
  endDamageReduction: number;
  basicMeleeDamage: number;
}
