import { describe, expect, it } from "vitest";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  areSectorsSameOrAdjacent,
  buildPlayerView,
  computeFinalDamage,
  computeMasterDerived,
  createCityMap,
  createEmptyInventory,
  getBoundedFieldBuildCost,
  getBoundedFieldMaxHp,
  getBuildingAt,
  getItemEffectivePrice,
  getSectorAt,
  getStartingYen,
  hasLineOfSight,
  isPosInsideBuildingInterior,
  isTileWalkable,
  resolveCombatTurn,
  type AuthoritativeBoundedField,
  type CombatPlayerState,
  type GridCoord,
  type SectorMapData,
} from "../index.js";

function createTestPlayer(
  id: string,
  name: string,
  masterId: string,
  servantId: string,
  pos: GridCoord,
  servantPos = pos,
  servantMaterialized = false,
): CombatPlayerState {
  const m = FATE_ZERO_MASTERS.find((x) => x.id === masterId)!;
  const s = FATE_ZERO_SERVANTS.find((x) => x.id === servantId)!;
  const md = computeMasterDerived(m.stats, m.passiveFlags);
  const sd = {
    hpMax: Math.round(200 + s.stats.end * 0.4),
    manaMax: Math.round(150 + s.stats.mana * 0.9),
  };

  return {
    playerId: id,
    publicEntityId: `civ_${id}`,
    publicServantId: `srv_${id}`,
    displayName: name,
    masterId,
    servantId,
    pos: { ...pos },
    servantPos: { ...servantPos },
    servantMaterialized,
    hp: md.hpMax,
    hpMax: md.hpMax,
    mana: md.manaMax,
    manaMax: md.manaMax,
    stamina: md.staminaMax,
    staminaMax: md.staminaMax,
    shield: 0,
    masterBarrierShield: 0,
    volumenCooldownTurns: 0,
    servantHp: sd.hpMax,
    servantHpMax: sd.hpMax,
    servantMana: sd.manaMax,
    servantManaMax: sd.manaMax,
    servantShield: 0,
    servantBarrierShield: 0,
    invisibleAirActive: false,
    movementMode: "EXPLORATION",
    combatCooldownTurns: 0,
    eliminated: false,
    masterCooldowns: {},
    servantCooldowns: {},
    masterStatuses: [],
    servantStatuses: [],
    ammo: {
      originBullets: masterId === "kiritsugu" ? 3 : 0,
      c4Charges: masterId === "kiritsugu" ? 2 : 0,
      blackKeys: masterId === "kirei" ? 6 : 0,
      pistolAmmo: 0,
      sniperAmmo: 0,
    },
    inventory: createEmptyInventory(),
    boundedFieldKits: { lv2: 0, lv3: 0, lv4: 0 },
    boundedRebuildCooldownTurns: 0,
    commandSeals: 3,
    campingTurns: 0,
    pendingMovePath: [],
    pendingSprint: false,
    pendingStairTarget: null,
    pendingServantMovePath: [],
    pendingServantStairTarget: null,
    investigationStreak: 0,
    turnsSinceInvestigation: 0,
    masterZocAttempts: 0,
    servantZocAttempts: 0,
    lastMoveDistance: 0,
    sprintedLastTurn: false,
    yen: getStartingYen(masterId),
    daytimeOffenses: 0,
    pendingMasterAction: null,
    pendingServantAction: null,
  };
}

function findOpenStreetCorridor(map: SectorMapData, lengthNeeded: number): GridCoord[] {
  for (let y = 2; y < map.height - 2; y++) {
    for (let x = 2; x < map.width - lengthNeeded - 2; x++) {
      let ok = true;
      const seq: GridCoord[] = [];
      for (let i = 0; i < lengthNeeded; i++) {
        const cx = x + i;
        if (!isTileWalkable(map, cx, y, 0) || getBuildingAt(map, cx, y)) {
          ok = false;
          break;
        }
        seq.push({ x: cx, y, z: 0 });
      }
      if (ok) return seq;
    }
  }
  throw new Error("Could not find open street corridor on map");
}

function findRooftopDropSetup(map: SectorMapData): {
  kaynethPos: GridCoord;
  enemyPos: GridCoord;
  dropPos: GridCoord;
} {
  for (let y = 3; y < map.height - 3; y++) {
    for (let x = 3; x < map.width - 3; x++) {
      const kPos: GridCoord = { x, y, z: 2 };
      const ePos: GridCoord = { x: x + 1, y, z: 2 };
      const dPos: GridCoord = { x: x + 2, y, z: 0 };
      if (
        isTileWalkable(map, kPos.x, kPos.y, 2) &&
        isTileWalkable(map, ePos.x, ePos.y, 2) &&
        !isTileWalkable(map, dPos.x, dPos.y, 2) &&
        isTileWalkable(map, dPos.x, dPos.y, 0)
      ) {
        return { kaynethPos: kPos, enemyPos: ePos, dropPos: dPos };
      }
    }
  }
  throw new Error("Could not find rooftop edge geometry");
}

function findWalkableInSector(map: SectorMapData, sectorId: number, excludeBuildingId?: string): GridCoord {
  const sec = map.sectors?.find((s) => s.id === sectorId);
  if (!sec) throw new Error(`Sector ${sectorId} not found`);
  for (let r = 0; r <= 16; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = sec.centerPoint.x + dx;
        const y = sec.centerPoint.y + dy;
        const b = getBuildingAt(map, x, y);
        if (excludeBuildingId && b?.id === excludeBuildingId) continue;
        if (b) continue;
        if (
          isTileWalkable(map, x, y, 0) &&
          getSectorAt(map, x, y)?.id === sectorId
        ) {
          return { x, y, z: 0 };
        }
      }
    }
  }
  throw new Error(`No walkable street tile found in sector ${sectorId}`);
}

describe("Subphase 2.4.3 — Kayneth El-Melloi (Lord of Clock Tower) Audit", () => {
  const map = createCityMap();

  it("Passive Volumen Hydrargyrum: auto-blocks 1st hit up to 130 dmg, goes on 5t cooldown, overflows hits > 130, and recharges after 5 turns", () => {
    const line = findOpenStreetCorridor(map, 6);
    const kayneth = createTestPlayer("p1", "Kayneth", "kayneth", "diarmuid", line[0]);
    const kirei = createTestPlayer("p2", "Kirei", "kirei", "hassan", line[1]);
    // Kirei Bajiquan deals 35 + 85% * 85 = 107 raw -> 100% blocked by Volumen (130 cap)!
    kirei.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_2",
      targetTile: line[0],
    };

    const outHit1 = resolveCombatTurn({
      map,
      players: [kayneth, kirei],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
    });

    const k1 = outHit1.players.find((p) => p.playerId === "p1")!;
    const attackerAfter1 = outHit1.players.find((p) => p.playerId === "p2")!;
    expect(k1.hp).toBe(kayneth.hpMax); // 107+25? Even with wall/no wall <= 130 is blocked cleanly!
    expect(k1.volumenCooldownTurns).toBe(4); // 5 -> 4 at end of turn 2
    expect(outHit1.personalAlerts.some((a) => a.recipientPlayerId === "p1" && a.kind === "VOLUMEN_BLOCKED")).toBe(true);

    // Turn 3 (while on cooldown): 2nd attack hits HP directly!
    attackerAfter1.masterCooldowns = {};
    attackerAfter1.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: k1.pos,
    };
    const outHit2 = resolveCombatTurn({
      map,
      players: [k1, attackerAfter1],
      traps: [],
      npcs: [],
      turnNumber: 3,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
    });
    const k2 = outHit2.players.find((p) => p.playerId === "p1")!;
    expect(k2.hp).toBeLessThan(k1.hp); // Volumen on cooldown -> took real damage
    expect(k2.volumenCooldownTurns).toBe(3);

    // Overflow test: massive AoE against fresh Volumen (cap 130) blocks 130 and overflows remainder to HP
    const kOverflow = createTestPlayer("p3", "Kayneth2", "kayneth", "diarmuid", line[0]);
    kOverflow.hp = 600;
    kOverflow.hpMax = 600;
    const unshieldedCtrl = createTestPlayer("p5", "WaverCtrl", "waver", "iskandar", line[0]);
    unshieldedCtrl.hp = 600;
    unshieldedCtrl.hpMax = 600;
    const saber = createTestPlayer("p4", "ArtoriaMaster", "waver", "artoria", line[1], line[1], true);
    saber.pendingServantAction = {
      actor: "SERVANT",
      slot: "NP", // Excalibur massive AoE > 130 dmg!
      targetTile: line[0],
    };
    const outOverflow = resolveCombatTurn({
      map,
      players: [kOverflow, unshieldedCtrl, saber],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
    });
    const koAfter = outOverflow.players.find((p) => p.playerId === "p3")!;
    const ctrlAfter = outOverflow.players.find((p) => p.playerId === "p5")!;
    const dmgTakenByKayneth = kOverflow.hpMax - koAfter.hp;
    const dmgTakenByCtrl = unshieldedCtrl.hpMax - ctrlAfter.hp;
    expect(dmgTakenByCtrl).toBeGreaterThan(130);
    expect(dmgTakenByKayneth).toBe(dmgTakenByCtrl - 130);
    expect(koAfter.hp).toBeGreaterThan(0);

    // Advance remaining turns (cooldown 3 -> 2 -> 1 -> 0 on turn 6) so turn 7 blocks again!
    let kRec = k2;
    kRec.hp = kRec.hpMax;
    for (let t = 4; t <= 6; t++) {
      const step = resolveCombatTurn({
        map,
        players: [kRec],
        traps: [],
        npcs: [],
        turnNumber: t,
        day: 1,
        turnInDay: 17 + (t - 2),
        trigger: "ALL_READY",
      });
      kRec = step.players[0];
    }
    expect(kRec.volumenCooldownTurns).toBe(0);

    const kireiReady = createTestPlayer("p2", "Kirei", "kirei", "hassan", {
      x: kRec.pos.x + 1,
      y: kRec.pos.y,
      z: kRec.pos.z,
    });
    kireiReady.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: kRec.pos,
    };
    const outRecharged = resolveCombatTurn({
      map,
      players: [kRec, kireiReady],
      traps: [],
      npcs: [],
      turnNumber: 7,
      day: 1,
      turnInDay: 22,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
    });
    const kAfterRecharge = outRecharged.players.find((p) => p.playerId === "p1")!;
    expect(kAfterRecharge.hp).toBe(kAfterRecharge.hpMax); // Blocked again on Turn 7!
    expect(kAfterRecharge.volumenCooldownTurns).toBe(4);
  });

  it("Skill 1 (Mercury Whip): deals 25 + 65% MC (90 raw) Magical, 30 Mana, CD 2t->1t, Pulls/Pushes 1 tile (incl. Rooftop Fall), and triggers Ranged Evasion", () => {
    const line = findOpenStreetCorridor(map, 10);
    const kayneth = createTestPlayer("p1", "Kayneth", "kayneth", "diarmuid", line[0]);
    const target = createTestPlayer("p2", "Kiritsugu", "kiritsugu", "artoria", line[4]);

    kayneth.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_1",
      skillMode: "PULL_1",
      targetTile: line[4],
    };

    const kaynethDef = FATE_ZERO_MASTERS.find((m) => m.id === "kayneth")!;
    const targetDef = FATE_ZERO_MASTERS.find((m) => m.id === "kiritsugu")!;
    const targetDerived = computeMasterDerived(targetDef.stats, targetDef.passiveFlags);
    const rawWhip = Math.round(25 + kaynethDef.stats.mc * 0.65); // 90
    expect(rawWhip).toBe(90);
    const expectedDmg = computeFinalDamage({
      rawDamage: rawWhip,
      targetEndReductionPct: targetDerived.endDamageReduction,
    });

    // Pull 1 tile
    const outPull = resolveCombatTurn({
      map,
      players: [kayneth, target],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
    });
    const kPull = outPull.players.find((p) => p.playerId === "p1")!;
    const tPull = outPull.players.find((p) => p.playerId === "p2")!;
    expect(kPull.mana).toBe(kayneth.manaMax - 30);
    expect(kPull.masterCooldowns["SKILL_1"]).toBe(1); // 2 -> 1
    expect(tPull.hp).toBe(tPull.hpMax - expectedDmg);
    expect(tPull.pos).toEqual(line[3]); // Pulled 1 tile closer!

    // Push 1 tile off Rooftop edge -> +35 Fall damage!
    const roof = findRooftopDropSetup(map);
    const kRoof = createTestPlayer("p3", "KaynethRoof", "kayneth", "diarmuid", roof.kaynethPos);
    const tRoof = createTestPlayer("p4", "WaverRoof", "waver", "iskandar", roof.enemyPos);
    const wDef = FATE_ZERO_MASTERS.find((m) => m.id === "waver")!;
    const wDerived = computeMasterDerived(wDef.stats, wDef.passiveFlags);
    const whipDmgRoof = computeFinalDamage({
      rawDamage: rawWhip,
      targetEndReductionPct: wDerived.endDamageReduction,
    });
    kRoof.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_1",
      skillMode: "PUSH_1",
      targetTile: roof.enemyPos,
    };
    const outPush = resolveCombatTurn({
      map,
      players: [kRoof, tRoof],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
    });
    const tRoofAfter = outPush.players.find((p) => p.playerId === "p4")!;
    expect(tRoofAfter.pos).toEqual(roof.dropPos); // Dropped from z=2 to z=0!
    expect(tRoofAfter.hp).toBe(tRoof.hpMax - (whipDmgRoof + 35));

    // Ranged Evasion check when target runs out of Range 4
    const kEv = createTestPlayer("p1", "Kayneth", "kayneth", "diarmuid", line[0]);
    const tEv = createTestPlayer("p2", "Kiritsugu", "kiritsugu", "artoria", line[4]);
    tEv.pendingMovePath = [line[5], line[6], line[7]];
    kEv.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_1",
      skillMode: "PULL_1",
      targetTile: line[4],
    };
    const outEvade = resolveCombatTurn({
      map,
      players: [kEv, tEv],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_PASS",
    });
    const tEvAfter = outEvade.players.find((p) => p.playerId === "p2")!;
    expect(tEvAfter.hp).toBe(tEv.hpMax);
    expect(tEvAfter.pos).toEqual(line[7]); // Evaded & not pulled back!
    expect(outEvade.reactionResolutions.some((r) => r.kind === "RANGED_EVADE_PASS")).toBe(true);
  });

  it("Skill 2 (Mercury Sensor): places orb (max 2 active), detects Tokiomi & Servants outside Kayneth's LOS breaking NPC disguise, and ignores Ryuunosuke & NPCs", () => {
    const line = findOpenStreetCorridor(map, 16);
    const kayneth = createTestPlayer("p1", "Kayneth", "kayneth", "diarmuid", line[0]);
    // Put orb at line[3] (range 3), move Kayneth away or put targets at line[11] & sensor at line[10] (outside 8t LOS)
    // First test placement + Max 2 cap
    kayneth.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_2",
      targetTile: line[3],
    };
    const outPlace1 = resolveCombatTurn({
      map,
      players: [kayneth],
      traps: [],
      mercurySensors: [
        { id: "old_1", ownerPlayerId: "p1", pos: line[1], radius: 3, createdTurn: 1 },
        { id: "old_2", ownerPlayerId: "p1", pos: line[2], radius: 3, createdTurn: 2 },
      ],
      npcs: [],
      turnNumber: 3,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
    });
    const kPlace = outPlace1.players[0];
    expect(kPlace.mana).toBe(kayneth.manaMax - 35);
    expect(kPlace.masterCooldowns["SKILL_2"]).toBe(3); // 4 -> 3
    expect(outPlace1.mercurySensors).toHaveLength(2); // old_1 replaced!
    expect(outPlace1.mercurySensors.some((s) => s.id === "old_1")).toBe(false);
    expect(outPlace1.mercurySensors.some((s) => s.pos.x === line[3].x)).toBe(true);

    // Sensor at line[12] (outside Kayneth's 8-tile LOS at line[0]) detects Tokiomi (line[14]), Enemy Servant, ignores Ryuunosuke (line[13]), and ignores NPCs (line[11])
    const toki = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", line[14]);
    const ryuu = createTestPlayer("p3", "Ryuunosuke", "ryuunosuke", "gilles", line[13]);
    const saberOwner = createTestPlayer("p4", "Waver", "waver", "artoria", line[15], line[12], true);

    const farSensor = {
      id: "far_sensor",
      ownerPlayerId: "p1",
      pos: line[12],
      radius: 3,
      createdTurn: 3,
    };

    const outSweep = resolveCombatTurn({
      map,
      players: [kPlace, toki, ryuu, saberOwner],
      traps: [],
      mercurySensors: [farSensor],
      npcs: [
        {
          npcId: "npc_1",
          publicEntityId: "civ_npc_1",
          appearanceId: "civ_01",
          fullName: "Kenji Sato",
          homeSectorId: 1,
          nightShift: true,
          pos: line[11],
          routeIndex: 0,
          waypointIndex: 0,
          direction: 1,
          lastMoveDistance: 0,
          alive: true,
        },
      ],
      turnNumber: 4,
      day: 1,
      turnInDay: 20,
      trigger: "ALL_READY",
    });

    expect(
      outSweep.mercurySensorDetections.some(
        (d) => d.targetPlayerId === "p2" && d.targetKind === "MASTER",
      ),
    ).toBe(true);
    expect(
      outSweep.mercurySensorDetections.some(
        (d) => d.targetPlayerId === "p4" && d.targetKind === "SERVANT",
      ),
    ).toBe(true);
    expect(
      outSweep.mercurySensorDetections.some((d) => d.targetPlayerId === "p3"),
    ).toBe(false); // Ryuunosuke Profane Mind immune!

    const detectedKeys = new Set(
      outSweep.mercurySensorDetections.map((d) => `${d.targetKind}:${d.targetPlayerId}`),
    );
    const view = buildPlayerView({
      map,
      viewer: { playerId: "p1", pos: line[0] },
      allPlayers: outSweep.players.map((p, idx) => ({
        slotIndex: idx + 1,
        playerId: p.playerId,
        publicEntityId: p.publicEntityId,
        publicServantId: p.publicServantId,
        appearanceId: "civ_01",
        displayName: p.displayName,
        masterId: p.masterId,
        masterTitle: p.masterId,
        servantId: p.servantId,
        servantClass: "ARCHER",
        servantTrueName: p.servantId,
        pos: p.pos,
        lastMoveDistance: 0,
        sprintedLastTurn: false,
        servantMaterialized: p.servantMaterialized,
        servantPos: p.servantPos,
      })),
      npcs: outSweep.npcs,
      dayPhase: "NIGHT",
      ownMercurySensors: outSweep.mercurySensors,
      sensorDetectedTargetKeys: detectedKeys,
      includeDebugGm: false,
    });

    const visibleToki = view.visibleCivilians.find((c) => c.publicEntityId === "civ_p2");
    const visibleRyuu = view.visibleCivilians.find((c) => c.publicEntityId === "civ_p3");
    const visibleNpc = view.visibleCivilians.find((c) => c.publicEntityId === "civ_npc_1");
    const visibleSrv = view.visibleServants.find((s) => s.publicServantId === "srv_p4");

    expect(visibleToki?.sensorDetected).toBe(true);
    expect(visibleRyuu).toBeUndefined(); // Outside LOS and Profane Mind immune to sensor!
    expect(visibleNpc).toBeUndefined(); // NPCs are not revealed outside LOS by Mercury Sensor!
    expect(visibleSrv?.sensorDetected).toBe(true);
  });

  it("Skill 3 (Arcane Fortress Passive): +50% Bounded Field HP (300/600/1200/1800) and half build/kit/upkeep cost", () => {
    expect(getBoundedFieldMaxHp(1, "kayneth")).toBe(300);
    expect(getBoundedFieldMaxHp(2, "kayneth")).toBe(600);
    expect(getBoundedFieldMaxHp(3, "kayneth")).toBe(1200);
    expect(getBoundedFieldMaxHp(4, "kayneth")).toBe(1800);

    const kLv4 = getBoundedFieldBuildCost(4, "kayneth");
    const wLv4 = getBoundedFieldBuildCost(4, "waver");
    expect(kLv4.buildManaCost).toBe(Math.ceil(wLv4.buildManaCost / 2));
    expect(kLv4.upkeepManaPerDay).toBe(Math.ceil(wLv4.upkeepManaPerDay / 2));
    expect(getItemEffectivePrice("BOUNDED_KIT_LV3", "kayneth", 0, false)).toBe(120);
    expect(getItemEffectivePrice("BOUNDED_KIT_LV3", "waver", 0, false)).toBe(240);
  });

  it("Skill 4 (Master's Domain): requires active Bounded Field, costs 80 Mana, grants +3 Base Vision for 3t, and recalls Servant from same or adjacent sector", () => {
    const bfBld = map.buildings.find((b) => b.category === "BASE_EMPTY" && !b.isLockedPreset)!;
    const baseSec = getSectorAt(map, bfBld.x + 1, bfBld.y + 1)!;
    let insidePos: GridCoord | null = null;
    for (let ty = bfBld.y + 1; ty < bfBld.y + bfBld.height - 1 && !insidePos; ty++) {
      for (let tx = bfBld.x + 1; tx < bfBld.x + bfBld.width - 1 && !insidePos; tx++) {
        if (isTileWalkable(map, tx, ty, 0)) insidePos = { x: tx, y: ty, z: 0 };
      }
    }
    expect(insidePos).not.toBeNull();

    const activeField: AuthoritativeBoundedField = {
      id: "bf_kayneth",
      publicFieldId: "pub_bf_kayneth",
      ownerPlayerId: "p1",
      buildingId: bfBld.id,
      sectorId: baseSec.id,
      level: 1,
      hp: 300,
      hpMax: 300,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };

    // Adjacent sector recall test
    const adjSector = map.sectors!.find(
      (s) => s.id !== baseSec.id && areSectorsSameOrAdjacent(map, baseSec.id, s.id),
    )!;
    const farSector = map.sectors!.find(
      (s) => !areSectorsSameOrAdjacent(map, baseSec.id, s.id),
    )!;
    const adjSrvPos = findWalkableInSector(map, adjSector.id, bfBld.id);
    const farSrvPos = findWalkableInSector(map, farSector.id, bfBld.id);

    const kayneth = createTestPlayer("p1", "Kayneth", "kayneth", "diarmuid", insidePos!, adjSrvPos, true);
    kayneth.pendingMasterAction = { actor: "MASTER", slot: "SKILL_4" };

    const out = resolveCombatTurn({
      map,
      players: [kayneth],
      traps: [],
      boundedFields: [activeField],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });

    const kAfter = out.players[0];
    expect(kAfter.mana).toBe(kayneth.manaMax - 80 + 5); // -80 cost + 5 active Bounded Field owner regen
    expect(kAfter.masterCooldowns["SKILL_4"]).toBe(6); // 7 -> 6
    expect(kAfter.masterStatuses.find((s) => s.kind === "MASTERS_DOMAIN")?.turnsRemaining).toBe(3);
    expect(isPosInsideBuildingInterior(map, bfBld, kAfter.servantPos)).toBe(true); // Recalled from adjacent sector!

    // +3 Vision extends base LOS from 8 to 11 tiles
    const line = findOpenStreetCorridor(map, 13);
    expect(hasLineOfSight(map, line[0], line[10], undefined, undefined, 0).visible).toBe(false);
    expect(hasLineOfSight(map, line[0], line[10], undefined, undefined, 3).visible).toBe(true);

    // Non-adjacent sector Servant is NOT recalled
    const kFar = createTestPlayer("p2", "KaynethFar", "kayneth", "diarmuid", insidePos!, farSrvPos, true);
    kFar.pendingMasterAction = { actor: "MASTER", slot: "SKILL_4" };
    const outFar = resolveCombatTurn({
      map,
      players: [kFar],
      traps: [],
      boundedFields: [{ ...activeField, ownerPlayerId: "p2" }],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });
    expect(outFar.players[0].servantPos).toEqual(farSrvPos);
  });
});
