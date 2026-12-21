import { describe, expect, it } from "vitest";
import mastersJson from "../data/masters/fate_zero.json";
import servantsJson from "../data/servants/fate_zero.json";
import type {
  MasterDefinition,
  ServantDefinition,
  SkillDefinition,
} from "../types/characters.js";
import { computeMasterDerived, computeServantDerived } from "./formulas.js";
import {
  computeEffectiveMasterStatsForPreview,
  computeLiveSkillPreview,
} from "./skillPreview.js";

const MASTERS = mastersJson as MasterDefinition[];
const SERVANTS = servantsJson as ServantDefinition[];

function makeBasicSkillDef(name = "Basic Attack"): SkillDefinition {
  return {
    slot: "BASIC" as SkillDefinition["slot"],
    name,
    range: "1",
    area: "Single target",
    damageText: "",
    cost: "0",
    cooldown: "0",
    tags: ["phys"],
    description: "Standard attack.",
  };
}

describe("skillPreview", () => {
  it("provides clean simplifiedDescription without markup tokens for all 7 Masters and 8 Servants", () => {
    expect(MASTERS).toHaveLength(7);
    expect(SERVANTS).toHaveLength(8);

    for (const master of MASTERS) {
      const skills = [master.passive, ...master.skills, makeBasicSkillDef()];
      for (const skill of skills) {
        const res = computeLiveSkillPreview(skill, {
          actorKind: "MASTER",
          actorId: master.id,
          masterStats: master.stats,
        });
        expect(res.simplifiedDescription.length).toBeGreaterThan(10);
        expect(res.simplifiedDescription).not.toMatch(/\{\{.*\}\}/);
      }
    }

    for (const servant of SERVANTS) {
      const skills = [
        servant.passive,
        ...servant.skills,
        servant.noblePhantasm,
        makeBasicSkillDef(),
      ];
      for (const skill of skills) {
        const res = computeLiveSkillPreview(skill, {
          actorKind: "SERVANT",
          actorId: servant.id,
          servantStats: servant.stats,
        });
        expect(res.simplifiedDescription.length).toBeGreaterThan(10);
        expect(res.simplifiedDescription).not.toMatch(/\{\{.*\}\}/);
      }
    }
  });

  it("matches exact pre-mitigation formulas for all damaging Master skills", () => {
    const byId = new Map(MASTERS.map((m) => [m.id, m]));

    // Kiritsugu: SKILL_2 (55 base + 25% target MC), SKILL_3 (65 C4)
    const kiritsugu = byId.get("kiritsugu")!;
    expect(
      computeLiveSkillPreview(kiritsugu.skills[1], {
        actorKind: "MASTER",
        actorId: "kiritsugu",
      }).liveDamage,
    ).toBe(55);
    expect(
      computeLiveSkillPreview(kiritsugu.skills[2], {
        actorKind: "MASTER",
        actorId: "kiritsugu",
      }).liveDamage,
    ).toBe(65);

    // Kirei: SKILL_1 (30 + 20% STR), SKILL_2 (35 + 85% STR), SKILL_4 (20 + 50% MC)
    const kirei = byId.get("kirei")!;
    expect(
      computeLiveSkillPreview(kirei.skills[0], {
        actorKind: "MASTER",
        actorId: "kirei",
      }).liveDamage,
    ).toBe(Math.round(30 + kirei.stats.str * 0.2));
    expect(
      computeLiveSkillPreview(kirei.skills[1], {
        actorKind: "MASTER",
        actorId: "kirei",
      }).liveDamage,
    ).toBe(Math.round(35 + kirei.stats.str * 0.85));
    expect(
      computeLiveSkillPreview(kirei.skills[3], {
        actorKind: "MASTER",
        actorId: "kirei",
      }).liveDamage,
    ).toBe(Math.round(20 + kirei.stats.mc * 0.5));

    // Tokiomi: SKILL_1 (20 + 45% MC), SKILL_2 (50 + 95% MC)
    const tokiomi = byId.get("tokiomi")!;
    expect(
      computeLiveSkillPreview(tokiomi.skills[0], {
        actorKind: "MASTER",
        actorId: "tokiomi",
      }).liveDamage,
    ).toBe(Math.round(20 + tokiomi.stats.mc * 0.45));
    expect(
      computeLiveSkillPreview(tokiomi.skills[1], {
        actorKind: "MASTER",
        actorId: "tokiomi",
      }).liveDamage,
    ).toBe(Math.round(50 + tokiomi.stats.mc * 0.95));

    // Kayneth: SKILL_1 (25 + 65% MC)
    const kayneth = byId.get("kayneth")!;
    expect(
      computeLiveSkillPreview(kayneth.skills[0], {
        actorKind: "MASTER",
        actorId: "kayneth",
      }).liveDamage,
    ).toBe(Math.round(25 + kayneth.stats.mc * 0.65));

    // Kariya: SKILL_3 (15 + 35% MC), SKILL_4 (12 + 30% MC)
    const kariya = byId.get("kariya")!;
    expect(
      computeLiveSkillPreview(kariya.skills[2], {
        actorKind: "MASTER",
        actorId: "kariya",
      }).liveDamage,
    ).toBe(Math.round(15 + kariya.stats.mc * 0.35));
    expect(
      computeLiveSkillPreview(kariya.skills[3], {
        actorKind: "MASTER",
        actorId: "kariya",
      }).liveDamage,
    ).toBe(Math.round(12 + kariya.stats.mc * 0.3));

    // Ryuunosuke: SKILL_2 (40 + 90% STR)
    const ryuunosuke = byId.get("ryuunosuke")!;
    expect(
      computeLiveSkillPreview(ryuunosuke.skills[1], {
        actorKind: "MASTER",
        actorId: "ryuunosuke",
      }).liveDamage,
    ).toBe(Math.round(40 + ryuunosuke.stats.str * 0.9));
  });

  it("matches exact pre-mitigation formulas for all damaging Servant skills, NPs, and Basic Attacks", () => {
    const byId = new Map(SERVANTS.map((s) => [s.id, s]));

    // Artoria
    const artoria = byId.get("artoria")!;
    expect(
      computeLiveSkillPreview(makeBasicSkillDef(), {
        actorKind: "SERVANT",
        actorId: "artoria",
      }).liveDamage,
    ).toBe(computeServantDerived(artoria.stats, artoria).basicMeleeDamage);

    // Regression: HUD Basic Strike (Master) & Servant Strike (Servant) with slot "BASIC"
    const masterStrike = computeLiveSkillPreview(
      {
        slot: "BASIC",
        name: "Basic Strike",
        range: "1–3 tiles (Weapon)",
        area: "Single Target",
        damageText: "STR / AIM Scaling",
        cost: "0 Mana",
        cooldown: "0 turns",
        tags: ["phys"],
        description: "Standard firearm/melee strike scaling with Master STR/AIM vs Enemy END.",
      },
      { actorKind: "MASTER", actorId: "kiritsugu" },
    );
    expect(masterStrike.liveDamage).toBeGreaterThan(0);
    expect(masterStrike.simplifiedDescription).not.toContain("movement");

    const servantStrike = computeLiveSkillPreview(
      {
        slot: "BASIC",
        name: "Servant Strike",
        range: "1–2 tiles",
        area: "Single Target",
        damageText: "STR / AGI Scaling",
        cost: "0 Mana",
        cooldown: "0 turns",
        tags: ["phys", "mag"],
        description: "Basic Servant weapon attack scaling with STR/AGI vs Target END.",
      },
      { actorKind: "SERVANT", actorId: "artoria" },
    );
    expect(servantStrike.liveDamage).toBe(
      computeServantDerived(artoria.stats, artoria).basicMeleeDamage,
    );
    expect(
      computeLiveSkillPreview(artoria.skills[3], {
        actorKind: "SERVANT",
        actorId: "artoria",
      }).liveDamage,
    ).toBe(Math.round(65 + artoria.stats.str * 0.15 + artoria.stats.mana * 0.1));
    expect(
      computeLiveSkillPreview(artoria.noblePhantasm, {
        actorKind: "SERVANT",
        actorId: "artoria",
      }).liveDamage,
    ).toBe(Math.round(180 + artoria.stats.mana * 0.25));

    // Diarmuid
    const diarmuid = byId.get("diarmuid")!;
    expect(
      computeLiveSkillPreview(diarmuid.skills[0], {
        actorKind: "SERVANT",
        actorId: "diarmuid",
      }).liveDamage,
    ).toBe(Math.round(60 + diarmuid.stats.str * 0.16));
    expect(
      computeLiveSkillPreview(diarmuid.skills[1], {
        actorKind: "SERVANT",
        actorId: "diarmuid",
      }).liveDamage,
    ).toBe(Math.round(55 + diarmuid.stats.str * 0.15));
    expect(
      computeLiveSkillPreview(diarmuid.skills[2], {
        actorKind: "SERVANT",
        actorId: "diarmuid",
      }).liveDamage,
    ).toBe(Math.round(45 + diarmuid.stats.str * 0.14));
    expect(
      computeLiveSkillPreview(diarmuid.noblePhantasm, {
        actorKind: "SERVANT",
        actorId: "diarmuid",
      }).liveDamage,
    ).toBe(Math.round(150 + diarmuid.stats.str * 0.24));

    // Gilgamesh
    const gilgamesh = byId.get("gilgamesh")!;
    expect(
      computeLiveSkillPreview(makeBasicSkillDef(), {
        actorKind: "SERVANT",
        actorId: "gilgamesh",
      }).liveDamage,
    ).toBe(Math.round(25 + gilgamesh.stats.aim * 0.1));
    expect(
      computeLiveSkillPreview(gilgamesh.skills[0], {
        actorKind: "SERVANT",
        actorId: "gilgamesh",
      }).liveDamage,
    ).toBe(Math.round(60 + gilgamesh.stats.aim * 0.12 + gilgamesh.stats.mana * 0.08));
    expect(
      computeLiveSkillPreview(gilgamesh.skills[1], {
        actorKind: "SERVANT",
        actorId: "gilgamesh",
      }).liveDamage,
    ).toBe(Math.round(35 + gilgamesh.stats.mana * 0.1));
    expect(
      computeLiveSkillPreview(gilgamesh.skills[3], {
        actorKind: "SERVANT",
        actorId: "gilgamesh",
      }).liveDamage,
    ).toBe(Math.round(25 + gilgamesh.stats.aim * 0.1));
    expect(
      computeLiveSkillPreview(gilgamesh.noblePhantasm, {
        actorKind: "SERVANT",
        actorId: "gilgamesh",
      }).liveDamage,
    ).toBe(Math.round(200 + gilgamesh.stats.mana * 0.28));

    // Iskandar
    const iskandar = byId.get("iskandar")!;
    expect(
      computeLiveSkillPreview(iskandar.skills[0], {
        actorKind: "SERVANT",
        actorId: "iskandar",
      }).liveDamage,
    ).toBe(Math.round(65 + iskandar.stats.str * 0.16));
    expect(
      computeLiveSkillPreview(iskandar.skills[3], {
        actorKind: "SERVANT",
        actorId: "iskandar",
      }).liveDamage,
    ).toBe(Math.round(50 + iskandar.stats.str * 0.1 + iskandar.stats.mana * 0.14));
    expect(
      computeLiveSkillPreview(iskandar.noblePhantasm, {
        actorKind: "SERVANT",
        actorId: "iskandar",
      }).liveDamage,
    ).toBe(50);

    // Gilles
    const gilles = byId.get("gilles")!;
    expect(
      computeLiveSkillPreview(makeBasicSkillDef(), {
        actorKind: "SERVANT",
        actorId: "gilles",
      }).liveDamage,
    ).toBe(Math.round(25 + gilles.stats.mana * 0.12));
    expect(
      computeLiveSkillPreview(gilles.skills[0], {
        actorKind: "SERVANT",
        actorId: "gilles",
      }).liveDamage,
    ).toBe(45);
    expect(
      computeLiveSkillPreview(gilles.skills[1], {
        actorKind: "SERVANT",
        actorId: "gilles",
      }).liveDamage,
    ).toBe(Math.round(50 + gilles.stats.mana * 0.18));
    expect(
      computeLiveSkillPreview(gilles.skills[3], {
        actorKind: "SERVANT",
        actorId: "gilles",
      }).liveDamage,
    ).toBe(Math.round(65 + gilles.stats.mana * 0.15));
    expect(
      computeLiveSkillPreview(gilles.noblePhantasm, {
        actorKind: "SERVANT",
        actorId: "gilles",
      }).liveDamage,
    ).toBe(110);

    // Hassan
    const hassan = byId.get("hassan")!;
    expect(
      computeLiveSkillPreview(hassan.skills[1], {
        actorKind: "SERVANT",
        actorId: "hassan",
      }).liveDamage,
    ).toBe(Math.round(45 + hassan.stats.aim * 0.12));
    expect(
      computeLiveSkillPreview(hassan.skills[3], {
        actorKind: "SERVANT",
        actorId: "hassan",
      }).liveDamage,
    ).toBe(Math.round(70 + hassan.stats.str * 0.18));
    expect(
      computeLiveSkillPreview(hassan.noblePhantasm, {
        actorKind: "SERVANT",
        actorId: "hassan",
      }).liveDamage,
    ).toBe(computeServantDerived(hassan.stats, hassan).basicMeleeDamage);

    // Lancelot
    const lancelot = byId.get("lancelot")!;
    expect(
      computeLiveSkillPreview(lancelot.skills[0], {
        actorKind: "SERVANT",
        actorId: "lancelot",
      }).liveDamage,
    ).toBe(Math.round(40 + lancelot.stats.aim * 0.14));
    expect(
      computeLiveSkillPreview(lancelot.skills[3], {
        actorKind: "SERVANT",
        actorId: "lancelot",
      }).liveDamage,
    ).toBe(Math.round(70 + lancelot.stats.str * 0.18));

    // B.B.
    const bb = byId.get("bb")!;
    expect(
      computeLiveSkillPreview(makeBasicSkillDef(), {
        actorKind: "SERVANT",
        actorId: "bb",
      }).liveDamage,
    ).toBe(Math.round(25 + bb.stats.mana * 0.12));
    expect(
      computeLiveSkillPreview(bb.skills[2], {
        actorKind: "SERVANT",
        actorId: "bb",
      }).liveDamage,
    ).toBe(Math.round(55 + bb.stats.mana * 0.16));
    expect(
      computeLiveSkillPreview(bb.skills[3], {
        actorKind: "SERVANT",
        actorId: "bb",
      }).liveDamage,
    ).toBe(Math.round(60 + bb.stats.mana * 0.14));
    expect(
      computeLiveSkillPreview(bb.noblePhantasm, {
        actorKind: "SERVANT",
        actorId: "bb",
      }).liveDamage,
    ).toBe(Math.round(160 + bb.stats.mana * 0.24));
  });

  it("returns liveDamage: null for pure utility, buff, heal, and shield skills", () => {
    const masterUtilitySlots: Array<[string, number]> = [
      ["kiritsugu", 0], // Time Alter
      ["kiritsugu", 3], // Sniper Perch
      ["kirei", 2], // Church Blessing
      ["tokiomi", 2], // Elegant Barrier
      ["tokiomi", 3], // Aristocrat's Flow
      ["kayneth", 1], // Mercury Sensor
      ["kayneth", 2], // Arcane Fortress
      ["kayneth", 3], // Master's Domain
      ["waver", 0], // Field Analysis
      ["waver", 1], // Decipher Legend
      ["waver", 2], // Tactical Plan
      ["waver", 3], // Calculated Retreat
      ["kariya", 0], // Spy Swarm
      ["kariya", 1], // Blood Sacrifice
      ["ryuunosuke", 0], // Night Hunt
      ["ryuunosuke", 2], // Trail of Terror
      ["ryuunosuke", 3], // Sadistic Adrenaline
    ];
    for (const [id, idx] of masterUtilitySlots) {
      const m = MASTERS.find((x) => x.id === id)!;
      expect(
        computeLiveSkillPreview(m.skills[idx], { actorKind: "MASTER", actorId: id }).liveDamage,
      ).toBeNull();
      expect(
        computeLiveSkillPreview(m.passive, { actorKind: "MASTER", actorId: id }).liveDamage,
      ).toBeNull();
    }

    const servantUtilitySlots: Array<[string, number]> = [
      ["artoria", 0], // Invisible Air
      ["artoria", 1], // Mana Burst
      ["artoria", 2], // Instinct
      ["diarmuid", 3], // Love Spot
      ["gilgamesh", 2], // Golden Armor
      ["iskandar", 1], // Conqueror's Charisma
      ["iskandar", 2], // Chariot Flight
      ["gilles", 2], // Profane Ritual
      ["hassan", 0], // Split Persona
      ["hassan", 2], // Body Swap
      ["lancelot", 1], // For Someone's Glory
      ["lancelot", 2], // Relentless Fury
      ["bb", 0], // Domina Coronam
      ["bb", 1], // Ten Crowns
    ];
    for (const [id, idx] of servantUtilitySlots) {
      const s = SERVANTS.find((x) => x.id === id)!;
      expect(
        computeLiveSkillPreview(s.skills[idx], { actorKind: "SERVANT", actorId: id }).liveDamage,
      ).toBeNull();
      expect(
        computeLiveSkillPreview(s.passive, { actorKind: "SERVANT", actorId: id }).liveDamage,
      ).toBeNull();
    }
    const lancelot = SERVANTS.find((x) => x.id === "lancelot")!;
    expect(
      computeLiveSkillPreview(lancelot.noblePhantasm, {
        actorKind: "SERVANT",
        actorId: "lancelot",
      }).liveDamage,
    ).toBeNull();
  });

  it("reacts immediately to live stat changes, weapon swaps, and active statuses/flags", () => {
    const kirei = MASTERS.find((m) => m.id === "kirei")!;
    const baseBajiquan = computeLiveSkillPreview(kirei.skills[1], {
      actorKind: "MASTER",
      actorId: "kirei",
      masterStats: { ...kirei.stats, str: 50 },
    });
    const highStrBajiquan = computeLiveSkillPreview(kirei.skills[1], {
      actorKind: "MASTER",
      actorId: "kirei",
      masterStats: { ...kirei.stats, str: 100 },
    });
    expect(baseBajiquan.liveDamage).toBe(Math.round(35 + 50 * 0.85));
    expect(highStrBajiquan.liveDamage).toBe(Math.round(35 + 100 * 0.85));
    expect(highStrBajiquan.liveDamage!).toBeGreaterThan(baseBajiquan.liveDamage!);

    // Master weapon switching
    const starter = computeLiveSkillPreview(makeBasicSkillDef(), {
      actorKind: "MASTER",
      actorId: "kirei",
      masterStats: { ...kirei.stats, str: 80 },
      equippedWeapon: "STARTER_WEAPON",
    });
    const sniper = computeLiveSkillPreview(makeBasicSkillDef(), {
      actorKind: "MASTER",
      actorId: "kirei",
      masterStats: { ...kirei.stats, str: 80 },
      equippedWeapon: "SNIPER_RIFLE",
    });
    const runicDagger = computeLiveSkillPreview(makeBasicSkillDef(), {
      actorKind: "MASTER",
      actorId: "kirei",
      masterStats: { ...kirei.stats, str: 80 },
      equippedWeapon: "RUNIC_DAGGER",
    });
    expect(starter.liveDamage).toBe(computeMasterDerived({ ...kirei.stats, str: 80 }).basicAttackDamage);
    expect(sniper.liveDamage).toBe(60);
    expect(runicDagger.liveDamage).toBe(Math.round(35 + 80 * 0.4));

    // Effective Master stats with Gandr, Profane Ritual, Sniper Perch
    const effMaster = computeEffectiveMasterStatsForPreview(
      { str: 40, agi: 60, mc: 50, end: 40, int: 50, aim: 80 },
      [
        { kind: "GANDR_CURSE", turnsRemaining: 2 },
        { kind: "PROFANE_RITUAL", turnsRemaining: 2 },
      ],
      { sniperPerchActive: true },
    );
    expect(effMaster.agi).toBe(Math.round(60 * 0.85));
    expect(effMaster.aim).toBe(Math.round(Math.round(Math.round(80 * 0.9) * 0.8) * 1.15));

    // Servant Overdrive, Arondight, Mad Enhancement, and Mana Burst
    const artoria = SERVANTS.find((s) => s.id === "artoria")!;
    const normalExcalibur = computeLiveSkillPreview(artoria.noblePhantasm, {
      actorKind: "SERVANT",
      actorId: "artoria",
    }).liveDamage!;
    const overdriveExcalibur = computeLiveSkillPreview(artoria.noblePhantasm, {
      actorKind: "SERVANT",
      actorId: "artoria",
      servantStatuses: [{ kind: "COMMAND_SEAL_OVERDRIVE", turnsRemaining: 1 }],
    }).liveDamage!;
    expect(overdriveExcalibur).toBeGreaterThan(normalExcalibur);

    const normalArtoriaBasic = computeLiveSkillPreview(makeBasicSkillDef(), {
      actorKind: "SERVANT",
      actorId: "artoria",
    }).liveDamage!;
    const manaBurstBasic = computeLiveSkillPreview(makeBasicSkillDef(), {
      actorKind: "SERVANT",
      actorId: "artoria",
      servantStatuses: [{ kind: "MANA_BURST", turnsRemaining: 1 }],
    }).liveDamage!;
    expect(manaBurstBasic).toBe(Math.round(normalArtoriaBasic * 1.45));

    const lancelot = SERVANTS.find((s) => s.id === "lancelot")!;
    const normalCrushing = computeLiveSkillPreview(lancelot.skills[3], {
      actorKind: "SERVANT",
      actorId: "lancelot",
    }).liveDamage!;
    const arondightMadCrushing = computeLiveSkillPreview(lancelot.skills[3], {
      actorKind: "SERVANT",
      actorId: "lancelot",
      activeFlags: { arondightActive: true, madEnhancementActive: true },
    }).liveDamage!;
    expect(arondightMadCrushing).toBe(Math.round((70 + 960 * 0.18) * 1.1));
    expect(arondightMadCrushing).toBeGreaterThan(normalCrushing);
  });
});
