import { describe, expect, it } from "vitest";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  computeProgressiveTetherUpkeep,
  computeServantDerived,
  createCityMap,
  createEmptyInventory,
  getBuildingAt,
  getSectorAt,
  isPosInsideBuildingInterior,
  isTileWalkable,
  resolveCombatTurn,
  type CombatPlayerState,
  type GridCoord,
  type SectorMapData,
} from "../index.js";
import {
  HASSAN_RECON_INVESTIGATE_MULT,
  HASSAN_RECON_MAX_ACTIVE,
  ZABANIYA_CLONE_COUNT,
  ZABANIYA_CLONE_REAL_HP,
  ZABANIYA_CLONE_TURNS,
  type SummonedUnitRecord,
} from "./servants/types.js";
import {
  applyDamageToHassanClone,
  computeHassanCloneTetherUpkeep,
  evaluateHassanPresenceConcealmentVisibility,
  isValidHassanRooftopClimb,
  projectHassanCloneForViewer,
  resolveHassanBodySwap,
  resolveHassanReconCloneInvestigate,
  resolveHassanRooftopClimb,
  resolveHassanShadowDaggers,
  resolveHassanSplitPersona,
  resolveHassanThroatStrike,
  resolveHassanZabaniya,
  updateHassanPresenceConcealmentAfterTurn,
} from "./servants/hassanAssassin.js";

function createTestPlayer(
  id: string,
  name: string,
  masterId: string,
  servantId: string,
  pos: GridCoord,
  servantPos = pos,
  servantMaterialized = true,
): CombatPlayerState {
  const m = FATE_ZERO_MASTERS.find((x) => x.id === masterId)!;
  const s = FATE_ZERO_SERVANTS.find((x) => x.id === servantId)!;
  const md = {
    hpMax: Math.round(100 + m.stats.end * 2.5),
    manaMax: Math.round(100 + m.stats.mc * 3.0),
    staminaMax: Math.round(100 + m.stats.end * 1.5),
  };
  const sd = computeServantDerived(s.stats, s);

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
    movementMode: "COMBAT",
    combatCooldownTurns: 0,
    eliminated: false,
    masterCooldowns: {},
    servantCooldowns: {},
    masterStatuses: [],
    servantStatuses: [],
    ammo: {
      originBullets: 0,
      c4Charges: 0,
      blackKeys: 0,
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
    pendingMasterAction: null,
    pendingServantAction: null,
  };
}

function findOpenStreetCorridor(map: SectorMapData, minLen: number): GridCoord[] {
  for (let y = 4; y < map.height - 4; y++) {
    let run: GridCoord[] = [];
    for (let x = 4; x < map.width - 4; x++) {
      if (isTileWalkable(map, x, y, 0) && !getBuildingAt(map, x, y)) {
        run.push({ x, y, z: 0 });
        if (run.length >= minLen) return run;
      } else {
        run = [];
      }
    }
  }
  throw new Error(`Could not find open street corridor of length ${minLen}`);
}

function findRooftopAndAdjacentStreet(map: SectorMapData): {
  street: GridCoord;
  rooftop: GridCoord;
} {
  for (let y = 2; y < map.height - 2; y++) {
    for (let x = 2; x < map.width - 2; x++) {
      if (!isTileWalkable(map, x, y, 2)) continue;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const sx = x + dx;
        const sy = y + dy;
        if (isTileWalkable(map, sx, sy, 0) && !getBuildingAt(map, sx, sy)) {
          return { street: { x: sx, y: sy, z: 0 }, rooftop: { x, y, z: 2 } };
        }
      }
    }
  }
  throw new Error("Could not find rooftop adjacent to street");
}

function findTileInDifferentSector(map: SectorMapData, sectorId: number): GridCoord {
  for (let y = 4; y < map.height - 4; y++) {
    for (let x = 4; x < map.width - 4; x++) {
      const sec = getSectorAt(map, x, y);
      if (sec && sec.id !== sectorId && isTileWalkable(map, x, y, 0) && !getBuildingAt(map, x, y)) {
        return { x, y, z: 0 };
      }
    }
  }
  throw new Error("Could not find tile in a different sector");
}

describe("Subphase 2.4.9 — Servant: Assassin (Hassan of the Hundred Personas)", () => {
  const map = createCityMap("A");

  it("Passive Presence Concealment (A+): invisible outside radius 2, revealed by sensors/status, and climbs rooftops at 0 extra cost", () => {
    const { street, rooftop } = findRooftopAndAdjacentStreet(map);
    const hassan = createTestPlayer("p1", "Kirei", "kirei", "hassan", street, street);

    // Distance 3 -> invisible under Presence Concealment
    const hiddenFar = evaluateHassanPresenceConcealmentVisibility({
      hassanPos: { x: street.x + 3, y: street.y, z: 0 },
      presenceConcealed: true,
      viewerPositions: [street],
      viewerHasLos: true,
    });
    expect(hiddenFar.visible).toBe(false);
    expect(hiddenFar.reason).toBe("PRESENCE_CONCEALMENT");

    // Distance 2 -> spotted within radius 2
    const spottedNear = evaluateHassanPresenceConcealmentVisibility({
      hassanPos: { x: street.x + 2, y: street.y, z: 0 },
      presenceConcealed: true,
      viewerPositions: [street],
      viewerHasLos: true,
    });
    expect(spottedNear.visible).toBe(true);
    expect(spottedNear.reason).toBe("WITHIN_RADIUS_2");

    // Detectable by Mercury Sensor or REVEALED status even beyond 2 tiles
    const sensorSpotted = evaluateHassanPresenceConcealmentVisibility({
      hassanPos: { x: street.x + 6, y: street.y, z: 0 },
      presenceConcealed: true,
      viewerPositions: [street],
      viewerHasLos: true,
      detectedBySensor: true,
    });
    expect(sensorSpotted.visible).toBe(true);
    expect(sensorSpotted.reason).toBe("MERCURY_SENSOR");

    const statusRevealed = evaluateHassanPresenceConcealmentVisibility({
      hassanPos: { x: street.x + 6, y: street.y, z: 0 },
      presenceConcealed: true,
      viewerPositions: [street],
      viewerHasLos: false,
      revealedByStatus: true,
    });
    expect(statusRevealed.visible).toBe(true);
    expect(statusRevealed.reason).toBe("REVEALED_STATUS");

    // Rooftop climb at 0 extra movement cost
    expect(isValidHassanRooftopClimb(map, street, rooftop)).toBe(true);
    const climb = resolveHassanRooftopClimb(map, hassan, rooftop);
    expect(climb.ok).toBe(true);
    expect(climb.extraMoveCost).toBe(0);
    expect(hassan.servantPos).toEqual(rooftop);

    // Descent back down also costs 0 extra movement
    const descend = resolveHassanRooftopClimb(map, hassan, street);
    expect(descend.ok).toBe(true);
    expect(descend.extraMoveCost).toBe(0);
    expect(hassan.servantPos).toEqual(street);
  });

  it("SKILL_1 Split Persona (Recon): max 1 active, Real HP 1, zero Tether upkeep, spoofs owner HP, 0.90x Investigate + counter-intel BEING_WATCHED", () => {
    const corridor = findOpenStreetCorridor(map, 10);
    const hassan = createTestPlayer("p1", "Kirei", "kirei", "hassan", corridor[0], corridor[0]);
    hassan.servantHp = 412;
    const rival = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", corridor[4], corridor[5]);
    const summons: SummonedUnitRecord[] = [];

    const cast1 = resolveHassanSplitPersona({
      map,
      player: hassan,
      targetTile: corridor[2],
      activeSummons: summons,
      turnNumber: 1,
    });
    expect(cast1.ok).toBe(true);
    expect(cast1.clone).toBeDefined();
    expect(hassan.servantMana).toBe(hassan.servantManaMax - 40);
    expect(hassan.servantCooldowns["SKILL_1"]).toBe(4);

    const recon = cast1.clone!;
    expect(recon.kind).toBe("HASSAN_RECON_CLONE");
    expect(recon.mov).toBe(7);
    expect(recon.hp).toBe(1);
    expect(recon.canAttack).toBe(false);
    expect(recon.canInvestigate).toBe(true);
    expect(recon.immuneToTether).toBe(true);
    expect(recon.spoofOwnerHp).toBe(true);

    // Zero Tether Mana penalty regardless of distance
    expect(computeHassanCloneTetherUpkeep(recon)).toBe(0);

    // Max 1 active Recon Clone
    hassan.servantCooldowns["SKILL_1"] = 0;
    const cast2 = resolveHassanSplitPersona({
      map,
      player: hassan,
      targetTile: corridor[1],
      activeSummons: summons,
      turnNumber: 2,
    });
    expect(cast2.ok).toBe(false);
    expect(summons.length).toBe(1);

    // Spoofs Hassan's true current HP to enemies, never leaks realHp: 1
    const enemyView = projectHassanCloneForViewer(
      recon,
      hassan.servantHp,
      hassan.servantHpMax,
      false,
      2,
    );
    expect(enemyView.hp).toBe(412);
    expect(enemyView.hpMax).toBe(hassan.servantHpMax);
    expect(enemyView.realHp).toBeUndefined();
    expect(enemyView.spoofOwnerHp).toBe(true);

    const ownView = projectHassanCloneForViewer(
      recon,
      hassan.servantHp,
      hassan.servantHpMax,
      true,
      1,
    );
    expect(ownView.realHp).toBe(1);

    // Recon Clone Investigate People: 0.90x multiplier on success
    const invSuccess = resolveHassanReconCloneInvestigate({
      map,
      owner: hassan,
      clone: recon,
      allPlayers: [hassan, rival],
      turnNumber: 2,
      reactionCheckMode: "FORCE_PASS",
    });
    expect(invSuccess.ok).toBe(true);
    expect(invSuccess.succeeded).toBe(true);
    expect(invSuccess.investigatedTargetIds).toContain(rival.playerId);
    const kireiDef = FATE_ZERO_MASTERS.find((m) => m.id === "kirei")!;
    const kireiNbSpeed = Number((0.7 + kireiDef.stats.int * 0.008).toFixed(2));
    expect(invSuccess.discoveryGain).toBe(
      Math.round(100 * kireiNbSpeed * HASSAN_RECON_INVESTIGATE_MULT),
    );
    expect(invSuccess.alerts.some((a) => a.kind === "BEING_WATCHED")).toBe(false);

    // Recon Clone Investigate People counter-intel failure: triggers BEING_WATCHED on target rival Master
    const invFail = resolveHassanReconCloneInvestigate({
      map,
      owner: hassan,
      clone: recon,
      allPlayers: [hassan, rival],
      turnNumber: 3,
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(invFail.ok).toBe(true);
    expect(invFail.succeeded).toBe(false);
    expect(invFail.notebookDeltas).toContainEqual({
      viewerPlayerId: rival.playerId,
      targetPlayerId: hassan.playerId,
      masterDelta: 50,
      servantDelta: 0,
      baseDelta: 0,
    });
    const watchedAlert = invFail.alerts.find(
      (a) => a.recipientPlayerId === rival.playerId && a.kind === "BEING_WATCHED",
    );
    expect(watchedAlert).toBeDefined();
    expect(watchedAlert?.message).toBe("You are being watched.");

    // Real HP 1 dies to any hit
    const hitKill = applyDamageToHassanClone(recon, 1);
    expect(hitKill.destroyed).toBe(true);
    expect(hitKill.hpRemaining).toBe(0);
    expect(HASSAN_RECON_MAX_ACTIVE).toBe(1);
  });

  it("SKILL_2 Shadow Daggers: Physical 45 + 12% AIM, preserves stealth from Rooftop (z===2), honors Ranged Evasion", () => {
    const { street, rooftop } = findRooftopAndAdjacentStreet(map);
    const hassan = createTestPlayer("p1", "Kirei", "kirei", "hassan", street, rooftop);
    const targetTile: GridCoord = { x: rooftop.x + 2, y: rooftop.y, z: 0 };
    const movedTile: GridCoord = { x: rooftop.x + 3, y: rooftop.y, z: 0 };
    const victim = createTestPlayer("p2", "Waver", "waver", "iskandar", movedTile, movedTile);

    // Evaded when target moved out of targeted tile and 1d100 < Target AGI passes
    const evadeRes = resolveHassanShadowDaggers({
      map,
      attacker: hassan,
      target: victim,
      targetKind: "MASTER",
      preTargetPos: targetTile,
      targetedTile: targetTile,
      turnNumber: 1,
      reactionCheckMode: "FORCE_PASS",
    });
    expect(evadeRes.executed).toBe(true);
    expect(evadeRes.evaded).toBe(true);
    expect(evadeRes.damage).toBe(0);
    expect(evadeRes.breaksPresenceConcealment).toBe(false);
    expect(evadeRes.reactionResolution?.kind).toBe("RANGED_EVADE_PASS");
    expect(
      updateHassanPresenceConcealmentAfterTurn({
        attackedThisTurn: true,
        usedShadowDaggersFromRooftop: !evadeRes.breaksPresenceConcealment,
        revealedStatusActive: false,
      }),
    ).toBe(true);

    // Reset CD and test hit from Rooftop when evasion fails
    hassan.servantCooldowns["SKILL_2"] = 0;
    const hitRes = resolveHassanShadowDaggers({
      map,
      attacker: hassan,
      target: victim,
      targetKind: "MASTER",
      preTargetPos: targetTile,
      targetedTile: targetTile,
      turnNumber: 2,
      reactionCheckMode: "FORCE_FAIL",
      rngMode: "FORCE_HIT",
    });
    expect(hitRes.executed).toBe(true);
    expect(hitRes.hit).toBe(true);
    expect(hitRes.damage).toBeGreaterThan(0);
    expect(hitRes.breaksPresenceConcealment).toBe(false);
    expect(hitRes.reactionResolution?.kind).toBe("RANGED_EVADE_FAIL");

    // Firing from Ground (z===0) breaks Presence Concealment
    const corridor = findOpenStreetCorridor(map, 6);
    hassan.servantPos = corridor[0];
    hassan.servantCooldowns["SKILL_2"] = 0;
    victim.pos = corridor[3];
    const groundHit = resolveHassanShadowDaggers({
      map,
      attacker: hassan,
      target: victim,
      targetKind: "MASTER",
      turnNumber: 3,
      rngMode: "FORCE_HIT",
    });
    expect(groundHit.executed).toBe(true);
    expect(groundHit.hit).toBe(true);
    expect(groundHit.breaksPresenceConcealment).toBe(true);
    expect(
      updateHassanPresenceConcealmentAfterTurn({
        attackedThisTurn: true,
        usedShadowDaggersFromRooftop: !groundHit.breaksPresenceConcealment,
        revealedStatusActive: false,
      }),
    ).toBe(false);
  });

  it("SKILL_3 Body Swap: swaps in same sector 100% imperceptibly and rejects cross-sector swaps", () => {
    const corridor = findOpenStreetCorridor(map, 6);
    const hassan = createTestPlayer("p1", "Kirei", "kirei", "hassan", corridor[0], corridor[0]);
    const summons: SummonedUnitRecord[] = [];
    resolveHassanSplitPersona({
      map,
      player: hassan,
      targetTile: corridor[2],
      activeSummons: summons,
      turnNumber: 1,
    });
    const clone = summons[0];

    const swapOk = resolveHassanBodySwap({
      map,
      player: hassan,
      clone,
      turnNumber: 1,
    });
    expect(swapOk.ok).toBe(true);
    expect(hassan.servantPos).toEqual(corridor[2]);
    expect(clone.pos).toEqual(corridor[0]);
    expect(swapOk.enemyVfx).toBe(false);
    expect(swapOk.enemySfx).toBe(false);
    expect(swapOk.enemyLogEvents).toHaveLength(0);
    expect(swapOk.enemyAlerts).toHaveLength(0);
    expect(hassan.servantMana).toBe(hassan.servantManaMax - 40 - 45);
    expect(hassan.servantCooldowns["SKILL_3"]).toBe(5);

    // Cross-sector swap rejected
    const curSector = getSectorAt(map, hassan.servantPos.x, hassan.servantPos.y)!;
    clone.pos = findTileInDifferentSector(map, curSector.id);
    hassan.servantCooldowns["SKILL_3"] = 0;
    const swapFail = resolveHassanBodySwap({
      map,
      player: hassan,
      clone,
      turnNumber: 2,
    });
    expect(swapFail.ok).toBe(false);
  });

  it("SKILL_4 Throat Strike: Physical 70 + 18% STR with guaranteed +50% Crit vs Masters, stealth, or outside LOS", () => {
    const corridor = findOpenStreetCorridor(map, 6);
    const hassan = createTestPlayer("p1", "Kirei", "kirei", "hassan", corridor[0], corridor[1]);
    const target = createTestPlayer("p2", "Tokiomi", "tokiomi", "artoria", corridor[2], corridor[2]);

    // Guaranteed crit vs Master
    const vsMaster = resolveHassanThroatStrike({
      map,
      attacker: hassan,
      target,
      targetKind: "MASTER",
      presenceConcealed: false,
      rngMode: "FORCE_HIT",
    });
    expect(vsMaster.executed).toBe(true);
    expect(vsMaster.hit).toBe(true);
    expect(vsMaster.crit).toBe(true);
    expect(vsMaster.guaranteedCritReason).toBe("TARGET_MASTER");

    // Guaranteed crit vs Servant from Presence Concealment stealth
    hassan.servantCooldowns["SKILL_4"] = 0;
    const vsServantStealth = resolveHassanThroatStrike({
      map,
      attacker: hassan,
      target,
      targetKind: "SERVANT",
      presenceConcealed: true,
      rngMode: "FORCE_HIT",
    });
    expect(vsServantStealth.executed).toBe(true);
    expect(vsServantStealth.crit).toBe(true);
    expect(vsServantStealth.guaranteedCritReason).toBe("STEALTH_AMBUSH");

    // Guaranteed crit vs Servant when outside target's LOS (e.g. Hassan on Rooftop z=2 attacking z=0? Range 1 on same/visible layer: test with targetBlockedDoors / smoke or blind spot)
    const { street, rooftop } = findRooftopAndAdjacentStreet(map);
    hassan.servantPos = rooftop;
    hassan.servantCooldowns["SKILL_4"] = 0;
    target.servantPos = street;
    const vsServantOutOfLos = resolveHassanThroatStrike({
      map,
      attacker: hassan,
      target,
      targetKind: "SERVANT",
      presenceConcealed: false,
      rngMode: "FORCE_HIT",
    });
    expect(vsServantOutOfLos.executed).toBe(true);
    expect(vsServantOutOfLos.crit).toBe(true);
    expect(vsServantOutOfLos.guaranteedCritReason).toBe("OUTSIDE_LOS");
  });

  it("NP Zabaniya: spawns 6 clones (6t, Real HP 1, identical Hit/Dodge/Damage, spoofOwnerHp)", () => {
    const corridor = findOpenStreetCorridor(map, 10);
    const hassan = createTestPlayer("p1", "Kirei", "kirei", "hassan", corridor[4], corridor[4]);
    hassan.servantHp = 333;
    const hassanDef = FATE_ZERO_SERVANTS.find((s) => s.id === "hassan")!;
    const derived = computeServantDerived(hassanDef.stats, hassanDef);
    const summons: SummonedUnitRecord[] = [];

    const npRes = resolveHassanZabaniya({
      map,
      player: hassan,
      activeSummons: summons,
      turnNumber: 4,
    });

    expect(npRes.ok).toBe(true);
    expect(npRes.clones).toHaveLength(ZABANIYA_CLONE_COUNT);
    expect(hassan.servantMana).toBe(hassan.servantManaMax - 220);
    expect(hassan.servantCooldowns["NP"]).toBe(11);

    for (const c of npRes.clones) {
      expect(c.kind).toBe("HASSAN_ZABANIYA_CLONE");
      expect(c.turnsRemaining).toBe(ZABANIYA_CLONE_TURNS);
      expect(c.hp).toBe(ZABANIYA_CLONE_REAL_HP);
      expect(c.hpMax).toBe(ZABANIYA_CLONE_REAL_HP);
      expect(c.hitPct).toBe(derived.hitMelee);
      expect(c.dodgePct).toBe(derived.dodge);
      expect(c.damage).toBe(derived.basicMeleeDamage);
      expect(c.spoofOwnerHp).toBe(true);
      expect(c.immuneToTether).toBe(true);
      expect(computeHassanCloneTetherUpkeep(c)).toBe(0);

      const enemyProjection = projectHassanCloneForViewer(
        c,
        hassan.servantHp,
        hassan.servantHpMax,
        false,
      );
      expect(enemyProjection.hp).toBe(333);
      expect(enemyProjection.realHp).toBeUndefined();
    }
  });

  it("Progressive Tether Escalation & resolveCombatTurn baseline compatibility", () => {
    // Hassan tetherRange = 20
    expect(computeProgressiveTetherUpkeep("hassan", 20, 20, 1)).toBe(0);
    expect(computeProgressiveTetherUpkeep("hassan", 25, 20, 1)).toBe(15);
    expect(computeProgressiveTetherUpkeep("hassan", 25, 20, 2)).toBe(21);
    expect(computeProgressiveTetherUpkeep("hassan", 25, 20, 3)).toBe(27);
    // Gilgamesh Independent Action halves penalties
    expect(computeProgressiveTetherUpkeep("gilgamesh", 40, 35, 3)).toBe(18);

    // Baseline resolveCombatTurn integration check (Master INVESTIGATE_PEOPLE counter-intel parity)
    const corridor = findOpenStreetCorridor(map, 6);
    const p1 = createTestPlayer("p1", "Kirei", "kirei", "hassan", corridor[0], corridor[0]);
    const p2 = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", corridor[2], corridor[2]);
    p1.pendingMasterAction = { actor: "MASTER", slot: "INVESTIGATE_PEOPLE" };

    const out = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [p1, p2],
      traps: [],
      reactionCheckMode: "FORCE_FAIL",
    });

    expect(out.personalAlerts.some((a) => a.recipientPlayerId === "p2" && a.kind === "BEING_WATCHED")).toBe(
      true,
    );
    expect(
      isPosInsideBuildingInterior(map, map.buildings[0], corridor[0]),
    ).toBe(false);
  });

  it("SKILL_3 Body Swap: swaps with both HASSAN_RECON_CLONE and HASSAN_ZABANIYA_CLONE across height layers (z = 0, 1, 2)", () => {
    const corridor = findOpenStreetCorridor(map, 6);
    const hassan = createTestPlayer("p1", "Kirei", "kirei", "hassan", corridor[0], corridor[0]);
    const dummy = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", corridor[5], corridor[5], false);
    const roofTile: GridCoord = { x: 20, y: 6, z: 2 };
    const reconClone: SummonedUnitRecord = {
      id: "recon_z2",
      publicEntityId: "pub_recon_z2",
      ownerPlayerId: "p1",
      kind: "HASSAN_RECON_CLONE",
      pos: roofTile,
      hp: 1,
      hpMax: 1,
      dodgePct: 28,
      hitPct: 0,
      damage: 0,
      damageType: "PHYSICAL",
      range: 0,
      mov: 7,
      aoeRadius: 0,
      footprintRadius: 0,
      turnsRemaining: 999,
      appliesZoc: false,
      canAttack: false,
      canInvestigate: true,
      immuneToTether: true,
      spoofOwnerHp: true,
    };

    hassan.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_3",
      targetTile: { x: roofTile.x, y: roofTile.y, z: 0 }, // even if clicked on z=0
    };

    const res1 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [hassan, dummy],
      traps: [],
      summons: [reconClone],
    });
    expect(res1.players[0].servantPos).toEqual(roofTile);
    expect(res1.summons?.[0].pos).toEqual(corridor[0]);

    // Now swap back with a Zabaniya clone on z = 1
    const secondFloorTile: GridCoord = { x: 20, y: 7, z: 1 };
    const zabaniyaClone: SummonedUnitRecord = {
      ...reconClone,
      id: "zab_z1",
      publicEntityId: "pub_zab_z1",
      kind: "HASSAN_ZABANIYA_CLONE",
      pos: secondFloorTile,
      turnsRemaining: 5,
      appliesZoc: true,
      canAttack: true,
      canInvestigate: false,
    };
    const hassanT2 = res1.players[0];
    hassanT2.servantCooldowns["SKILL_3"] = 0;
    hassanT2.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_3",
      targetEntityId: "pub_zab_z1",
    };

    const res2 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 3,
      trigger: "ALL_READY",
      players: [hassanT2, res1.players[1]],
      traps: [],
      summons: [zabaniyaClone],
    });
    expect(res2.players[0].servantPos).toEqual(secondFloorTile);
    expect(res2.summons?.[0].pos).toEqual(roofTile);
  });
});
