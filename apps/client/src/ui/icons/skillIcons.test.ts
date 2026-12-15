import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  CONSUMABLE_DEFINITIONS,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  MOBILITY_GEAR_DEFINITIONS,
  SHOP_DEFINITIONS,
  WEAPON_DEFINITIONS,
} from "@hgw/shared";
import {
  SKILL_ICON_REGISTRY,
  SkillIcon,
  SkillIconTile,
  getMasterSkillIconId,
  getServantSkillIconId,
  hasSkillIcon,
} from "./SkillIconSuite.js";

describe("SkillIconSuite 100% Coverage", () => {
  it("contains only unique IDs and valid categories", () => {
    const ids = SKILL_ICON_REGISTRY.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);

    const validCategories = new Set([
      "Masters",
      "Servants",
      "Core & Investigation",
      "Items & Equipment",
    ]);
    for (const entry of SKILL_ICON_REGISTRY) {
      expect(validCategories.has(entry.category)).toBe(true);
      expect(entry.label.trim().length).toBeGreaterThan(0);
    }
  });

  it("covers all 7 Masters (passive + 4 skills each)", () => {
    expect(FATE_ZERO_MASTERS).toHaveLength(7);
    for (const master of FATE_ZERO_MASTERS) {
      const passiveId = getMasterSkillIconId(master.id, master.passive.slot);
      expect(hasSkillIcon(passiveId), `Missing Master passive icon: ${passiveId}`).toBe(true);
      for (const skill of master.skills) {
        const skillId = getMasterSkillIconId(master.id, skill.slot);
        expect(hasSkillIcon(skillId), `Missing Master skill icon: ${skillId}`).toBe(true);
      }
    }
  });

  it("covers all 8 Servants (passive + 4 skills + NP each)", () => {
    expect(FATE_ZERO_SERVANTS).toHaveLength(8);
    for (const servant of FATE_ZERO_SERVANTS) {
      const passiveId = getServantSkillIconId(servant.id, servant.passive.slot);
      expect(hasSkillIcon(passiveId), `Missing Servant passive icon: ${passiveId}`).toBe(true);
      for (const skill of servant.skills) {
        const skillId = getServantSkillIconId(servant.id, skill.slot);
        expect(hasSkillIcon(skillId), `Missing Servant skill icon: ${skillId}`).toBe(true);
      }
      const npId = getServantSkillIconId(servant.id, servant.noblePhantasm.slot);
      expect(hasSkillIcon(npId), `Missing Servant NP icon: ${npId}`).toBe(true);
    }
  });

  it("covers Core & Investigation actions", () => {
    const requiredCore = [
      "basic_strike",
      "command_seal",
      "inv_people",
      "inv_life",
      "inv_field",
      "inv_tracks",
    ];
    for (const id of requiredCore) {
      expect(hasSkillIcon(id), `Missing core/investigation icon: ${id}`).toBe(true);
    }
  });

  it("covers 100% of Weapons, Mobility Gear, Consumables, and Shop Catalog items", () => {
    for (const weaponId of Object.keys(WEAPON_DEFINITIONS)) {
      expect(hasSkillIcon(weaponId), `Missing weapon icon: ${weaponId}`).toBe(true);
    }
    for (const mobilityId of Object.keys(MOBILITY_GEAR_DEFINITIONS)) {
      expect(hasSkillIcon(mobilityId), `Missing mobility gear icon: ${mobilityId}`).toBe(true);
    }
    for (const consumableId of Object.keys(CONSUMABLE_DEFINITIONS)) {
      expect(hasSkillIcon(consumableId), `Missing consumable icon: ${consumableId}`).toBe(true);
    }
    for (const shop of Object.values(SHOP_DEFINITIONS)) {
      for (const item of shop.items) {
        expect(hasSkillIcon(item.id), `Missing shop catalog icon: ${item.id}`).toBe(true);
      }
    }
  });

  it("renders a distinct SVG element for every registered icon", () => {
    for (const entry of SKILL_ICON_REGISTRY) {
      const html = renderToStaticMarkup(createElement(SkillIcon, { iconId: entry.id, size: 24 }));
      expect(html).toContain("<svg");
      expect(html).toContain(`data-icon-id="${entry.id}"`);
    }
  });

  it("renders SkillIconTile overlays for cooldown sweep, locked, silenced, sealed, and hotkey", () => {
    const html = renderToStaticMarkup(
      createElement(SkillIconTile, {
        iconId: "artoria:NP",
        label: "Excalibur",
        hotkey: "NP",
        cooldownTurns: 4,
        maxCooldownTurns: 12,
        disabled: true,
        lockedReason: "Invisible Air Active",
        silenced: true,
        sealed: true,
        active: true,
      }),
    );
    expect(html).toContain("4t");
    expect(html).toContain("NP");
    expect(html).toContain("conic-gradient");
    expect(html).toContain("Sealed");
  });
});
