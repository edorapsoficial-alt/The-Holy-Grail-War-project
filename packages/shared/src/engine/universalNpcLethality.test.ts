import { describe, expect, it } from "vitest";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  computeMasterDerived,
  computeServantDerived,
  createCityMap,
  createEmptyInventory,
  createMvpSectorMap,
  isInsideChurchBuilding,
  redactTurnLogForViewer,
  resolveCombatTurn,
  type AuthoritativeNpcState,
  type CombatPlayerState,
  type GridCoord,
  type SummonedUnitKind,
  type SummonedUnitPendingAction,
  type SummonedUnitRecord,
} from "../index.js";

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
  const md = computeMasterDerived(m.stats, m.passiveFlags);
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
    servantHp: sd.hpMax,
    servantHpMax: sd.hpMax,
    servantMana: sd.manaMax,
    servantManaMax: sd.manaMax,
    servantShield: 0,
    invisibleAirActive: servantId === "artoria",
    movementMode: "COMBAT",
    combatCooldownTurns: 2,
    eliminated: false,
    masterCooldowns: {},
    servantCooldowns: {},
    masterStatuses: [],
    servantStatuses: [],
    ammo: {
      originBullets: masterId === "kiritsugu" ? 3 : 0,
      c4Charges: masterId === "kiritsugu" ? 2 : 0,
    },
    inventory: createEmptyInventory(),
    pendingMovePath: [],
    pendingSprint: false,
    pendingStairTarget: null,
    pendingServantMovePath: [],
    pendingMasterAction: null,
    pendingServantAction: null,
    lastMoveDistance: 0,
    sprintedLastTurn: false,
  };
}

function createTestNpc(
  id: string,
  name: string,
  pos: GridCoord,
  nightShift = false,
): AuthoritativeNpcState {
  return {
    npcId: id,
    publicEntityId: `civ_${id}`,
    appearanceId: "civ_01",
    fullName: name,
    homeSectorId: 1,
    nightShift,
    pos: { ...pos },
    routeIndex: 0,
    waypointIndex: 0,
    direction: 1,
    lastMoveDistance: 0,
    alive: true,
  };
}

function createTestSummon(params: {
  id: string;
  kind: SummonedUnitKind;
  ownerPlayerId: string;
  pos: GridCoord;
  hp: number;
  mov: number;
  range: number;
  aoeRadius: number;
  damage: number;
  damageType: "PHYSICAL" | "MAGICAL";
  hitPct: number;
  footprintRadius: number;
  pendingAction?: SummonedUnitPendingAction;
}): SummonedUnitRecord {
  return {
    id: params.id,
    publicEntityId: `sum_${params.id}`,
    kind: params.kind,
    ownerPlayerId: params.ownerPlayerId,
    pos: { ...params.pos },
    hp: params.hp,
    hpMax: params.hp,
    mov: params.mov,
    range: params.range,
    aoeRadius: params.aoeRadius,
    damage: params.damage,
    damageType: params.damageType,
    hitPct: params.hitPct,
    dodgePct: 5,
    turnsRemaining: 3,
    footprintRadius: params.footprintRadius,
    appliesZoc: false,
    canAttack: true,
    canInvestigate: false,
    immuneToTether: true,
    spoofOwnerHp: false,
    ...(params.pendingAction ? { pendingAction: params.pendingAction } : {}),
  };
}

describe("Subphase 2.6.1 Universal NPC Combat Lethality", () => {
  const map = createMvpSectorMap();

  it("kills NPCs inside persistent scorchedZones and insectPlagueZones", () => {
    const tokiomi = createTestPlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", { x: 2, y: 2, z: 0 });
    const kariya = createTestPlayer("p2", "Kariya", "kariya", "lancelot", { x: 2, y: 6, z: 0 });
    const npcScorched = createTestNpc("npc_scorch", "Victim Scorch", { x: 15, y: 15, z: 0 });
    const npcPlague = createTestNpc("npc_plague", "Victim Plague", { x: 18, y: 18, z: 0 });

    const out = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 8, // NIGHT
      trigger: "TIMER_EXPIRED",
      players: [tokiomi, kariya],
      npcs: [npcScorched, npcPlague],
      traps: [],
      scorchedZones: [
        {
          id: "scorch_1",
          ownerPlayerId: "p1",
          center: { x: 15, y: 15, z: 0 },
          radius: 1,
          turnsRemaining: 2,
          burnDamage: 20,
        },
      ],
      insectPlagueZones: [
        {
          id: "plague_1",
          ownerPlayerId: "p2",
          center: { x: 18, y: 18, z: 0 },
          turnsRemaining: 2,
          tickDamage: 25,
        },
      ],
      rngMode: "FORCE_HIT",
    });

    expect(out.npcs.find((n) => n.npcId === "npc_scorch")?.alive).toBe(false);
    expect(out.npcs.find((n) => n.npcId === "npc_plague")?.alive).toBe(false);
    expect(out.killedNpcs.map((k) => k.npcId)).toContain("npc_scorch");
    expect(out.killedNpcs.map((k) => k.npcId)).toContain("npc_plague");
  });

  it("kills NPCs via FRAG_GRENADE, ARCANE_MINE, VENOM_CALTROPS, and C4 remote detonation", () => {
    const kiritsugu = createTestPlayer("p1", "Kiritsugu", "kiritsugu", "artoria", {
      x: 10,
      y: 15,
      z: 0,
    });
    kiritsugu.inventory!.consumables.push({ itemId: "FRAG_GRENADE", quantity: 1 });
    kiritsugu.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "FRAG_GRENADE",
      targetTile: { x: 13, y: 15, z: 0 },
    };

    const kirei = createTestPlayer("p2", "Kirei", "kirei", "hassan", { x: 2, y: 2, z: 0 });

    const npcFrag = createTestNpc("npc_frag", "Frag Victim", { x: 13, y: 15, z: 0 });
    const npcMine = createTestNpc("npc_mine", "Mine Victim", { x: 15, y: 19, z: 0 });
    const npcCaltrops = createTestNpc("npc_caltrops", "Caltrops Victim", { x: 19, y: 15, z: 0 });

    const out1 = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 8,
      trigger: "TIMER_EXPIRED",
      players: [kiritsugu, kirei],
      npcs: [npcFrag, npcMine, npcCaltrops],
      traps: [
        {
          id: "mine_1",
          ownerPlayerId: "p2",
          kind: "ARCANE_MINE",
          pos: { x: 15, y: 19, z: 0 },
          revealedTo: ["p2"],
        },
        {
          id: "caltrops_1",
          ownerPlayerId: "p2",
          kind: "VENOM_CALTROPS",
          pos: { x: 19, y: 15, z: 0 },
          revealedTo: ["p2"],
        },
      ],
      rngMode: "FORCE_HIT",
    });

    expect(out1.npcs.find((n) => n.npcId === "npc_frag")?.alive).toBe(false);
    expect(out1.npcs.find((n) => n.npcId === "npc_mine")?.alive).toBe(false);
    expect(out1.npcs.find((n) => n.npcId === "npc_caltrops")?.alive).toBe(false);
    expect(out1.killedNpcs.map((k) => k.npcId)).toEqual(
      expect.arrayContaining(["npc_frag", "npc_mine", "npc_caltrops"]),
    );

    // Now test C4 remote detonation
    const kiritsugu2 = createTestPlayer("p1", "Kiritsugu", "kiritsugu", "artoria", {
      x: 2,
      y: 2,
      z: 0,
    });
    kiritsugu2.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_3",
      skillMode: "DETONATE_C4",
    };
    const npcC4 = createTestNpc("npc_c4", "C4 Victim", { x: 15, y: 15, z: 0 });
    const outC4 = resolveCombatTurn({
      map,
      turnNumber: 5,
      day: 1,
      turnInDay: 8,
      trigger: "TIMER_EXPIRED",
      players: [kiritsugu2, kirei],
      npcs: [npcC4],
      traps: [
        {
          id: "c4_1",
          ownerPlayerId: "p1",
          kind: "C4",
          pos: { x: 15, y: 15, z: 0 },
          revealedTo: ["p1"],
        },
      ],
      rngMode: "FORCE_HIT",
    });
    expect(outC4.npcs.find((n) => n.npcId === "npc_c4")?.alive).toBe(false);
    expect(outC4.killedNpcs.map((k) => k.npcId)).toContain("npc_c4");
  });

  it("kills NPCs via B.B. Aurea Poculum, C.C.C., and Bug Injection trap", () => {
    const bbPlayer = createTestPlayer("p1", "B.B. Master", "tokiomi", "bb", { x: 12, y: 15, z: 0 });
    const dummy = createTestPlayer("p2", "Dummy", "kirei", "hassan", { x: 2, y: 2, z: 0 });

    // 1) Aurea Poculum (SKILL_3)
    bbPlayer.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_3",
      targetTile: { x: 15, y: 15, z: 0 },
    };
    const npcAurea = createTestNpc("npc_aurea", "Aurea Victim", { x: 15, y: 16, z: 0 });
    const outAurea = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 8,
      trigger: "TIMER_EXPIRED",
      players: [bbPlayer, dummy],
      npcs: [npcAurea],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(outAurea.npcs.find((n) => n.npcId === "npc_aurea")?.alive).toBe(false);
    expect(outAurea.killedNpcs.map((k) => k.npcId)).toContain("npc_aurea");

    // 2) C.C.C. (NP)
    const bbPlayer2 = createTestPlayer("p1", "B.B. Master", "tokiomi", "bb", { x: 12, y: 15, z: 0 });
    bbPlayer2.pendingServantAction = {
      actor: "SERVANT",
      slot: "NP",
      targetTile: { x: 15, y: 15, z: 0 },
    };
    const npcCcc = createTestNpc("npc_ccc", "CCC Victim", { x: 17, y: 17, z: 0 });
    const outCcc = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 8,
      trigger: "TIMER_EXPIRED",
      players: [bbPlayer2, dummy],
      npcs: [npcCcc],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(outCcc.npcs.find((n) => n.npcId === "npc_ccc")?.alive).toBe(false);
    expect(outCcc.killedNpcs.map((k) => k.npcId)).toContain("npc_ccc");

    // 3) Bug Injection Trap
    const bbPlayer3 = createTestPlayer("p1", "B.B. Master", "tokiomi", "bb", { x: 2, y: 6, z: 0 });
    const npcBug = createTestNpc("npc_bug", "Bug Victim", { x: 15, y: 15, z: 0 });
    const outBug = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 8,
      trigger: "TIMER_EXPIRED",
      players: [bbPlayer3, dummy],
      npcs: [npcBug],
      traps: [],
      bugTraps: [
        {
          id: "bug_1",
          ownerPlayerId: "p1",
          pos: { x: 15, y: 15, z: 0 },
          turnsRemaining: 3,
        },
      ],
      rngMode: "FORCE_HIT",
    });
    expect(outBug.npcs.find((n) => n.npcId === "npc_bug")?.alive).toBe(false);
    expect(outBug.killedNpcs.map((k) => k.npcId)).toContain("npc_bug");
  });

  it("kills NPCs via Gilles Tentacle Spiral, Sacrifice the Summoned, Sea Horror, and Giant Horror", () => {
    const dummy = createTestPlayer("p2", "Dummy", "kirei", "hassan", { x: 2, y: 2, z: 0 });

    // 1) Tentacle Spiral (SKILL_2)
    const gilles1 = createTestPlayer("p1", "Ryuunosuke", "ryuunosuke", "gilles", {
      x: 13,
      y: 15,
      z: 0,
    });
    gilles1.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      targetTile: { x: 15, y: 15, z: 0 },
    };
    const npcTentacle = createTestNpc("npc_tentacle", "Tentacle Victim", { x: 15, y: 15, z: 0 });
    const outTentacle = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 8,
      trigger: "TIMER_EXPIRED",
      players: [gilles1, dummy],
      npcs: [npcTentacle],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(outTentacle.npcs.find((n) => n.npcId === "npc_tentacle")?.alive).toBe(false);

    // 2) Sacrifice the Summoned (SKILL_4)
    const gilles2 = createTestPlayer("p1", "Ryuunosuke", "ryuunosuke", "gilles", {
      x: 13,
      y: 15,
      z: 0,
    });
    gilles2.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_4",
      targetTile: { x: 15, y: 15, z: 0 },
    };
    const npcSac = createTestNpc("npc_sac", "Sacrifice Victim", { x: 16, y: 15, z: 0 });
    const outSac = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 8,
      trigger: "TIMER_EXPIRED",
      players: [gilles2, dummy],
      npcs: [npcSac],
      traps: [],
      summons: [
        createTestSummon({
          id: "horror_1",
          kind: "SEA_HORROR",
          ownerPlayerId: "p1",
          pos: { x: 15, y: 15, z: 0 },
          hp: 100,
          mov: 2,
          range: 1,
          aoeRadius: 0,
          damage: 45,
          damageType: "MAGICAL",
          hitPct: 90,
          footprintRadius: 0,
        }),
      ],
      rngMode: "FORCE_HIT",
    });
    expect(outSac.npcs.find((n) => n.npcId === "npc_sac")?.alive).toBe(false);

    // 3) Giant Horror & Sea Horror Phase 4B attacks
    const gilles3 = createTestPlayer("p1", "Ryuunosuke", "ryuunosuke", "gilles", {
      x: 2,
      y: 6,
      z: 0,
    });
    const npcGh = createTestNpc("npc_gh", "Giant Horror Victim", { x: 16, y: 16, z: 0 });
    const npcSh = createTestNpc("npc_sh", "Sea Horror Victim", { x: 19, y: 19, z: 0 });
    const outHorrors = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 8,
      trigger: "TIMER_EXPIRED",
      players: [gilles3, dummy],
      npcs: [npcGh, npcSh],
      traps: [],
      summons: [
        createTestSummon({
          id: "gh_1",
          kind: "GIANT_HORROR",
          ownerPlayerId: "p1",
          pos: { x: 15, y: 15, z: 0 },
          hp: 450,
          mov: 2,
          range: 4,
          aoeRadius: 2,
          damage: 110,
          damageType: "MAGICAL",
          hitPct: 90,
          footprintRadius: 1,
          pendingAction: { type: "ATTACK", targetTile: { x: 16, y: 16, z: 0 } },
        }),
        createTestSummon({
          id: "sh_1",
          kind: "SEA_HORROR",
          ownerPlayerId: "p1",
          pos: { x: 19, y: 18, z: 0 },
          hp: 100,
          mov: 2,
          range: 1,
          aoeRadius: 0,
          damage: 45,
          damageType: "MAGICAL",
          hitPct: 90,
          footprintRadius: 0,
        }),
      ],
      rngMode: "FORCE_HIT",
    });
    expect(outHorrors.npcs.find((n) => n.npcId === "npc_gh")?.alive).toBe(false);
    expect(outHorrors.npcs.find((n) => n.npcId === "npc_sh")?.alive).toBe(false);
  });

  it("kills NPCs via Iskandar Via Expugnatio, Ionioi soldier, Hassan Zabaniya clone, and Lancelot Knight of Owner", () => {
    const dummy = createTestPlayer("p2", "Dummy", "kirei", "hassan", { x: 2, y: 2, z: 0 });

    // 1) Iskandar Via Expugnatio (SKILL_4) + Ionioi Hetairoi soldier
    const iskandar = createTestPlayer("p1", "Waver", "waver", "iskandar", { x: 13, y: 15, z: 0 });
    iskandar.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_4",
      targetTile: { x: 16, y: 15, z: 0 },
    };
    const npcVia = createTestNpc("npc_via", "Via Victim", { x: 15, y: 15, z: 0 });
    const npcSoldier = createTestNpc("npc_soldier", "Soldier Victim", { x: 19, y: 19, z: 0 });
    const outIskandar = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 8,
      trigger: "TIMER_EXPIRED",
      players: [iskandar, dummy],
      npcs: [npcVia, npcSoldier],
      traps: [],
      summons: [
        createTestSummon({
          id: "sol_1",
          kind: "IONIOI_SOLDIER",
          ownerPlayerId: "p1",
          pos: { x: 19, y: 18, z: 0 },
          hp: 120,
          mov: 3,
          range: 1,
          aoeRadius: 0,
          damage: 50,
          damageType: "PHYSICAL",
          hitPct: 95,
          footprintRadius: 0,
        }),
      ],
      rngMode: "FORCE_HIT",
    });
    expect(outIskandar.npcs.find((n) => n.npcId === "npc_via")?.alive).toBe(false);
    expect(outIskandar.npcs.find((n) => n.npcId === "npc_soldier")?.alive).toBe(false);

    // 2) Hassan Zabaniya clone
    const hassan = createTestPlayer("p1", "Kirei", "kirei", "hassan", { x: 2, y: 6, z: 0 });
    const npcZab = createTestNpc("npc_zab", "Zabaniya Victim", { x: 15, y: 15, z: 0 });
    const outHassan = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 8,
      trigger: "TIMER_EXPIRED",
      players: [hassan, dummy],
      npcs: [npcZab],
      traps: [],
      summons: [
        createTestSummon({
          id: "zab_1",
          kind: "HASSAN_ZABANIYA_CLONE",
          ownerPlayerId: "p1",
          pos: { x: 15, y: 14, z: 0 },
          hp: 90,
          mov: 3,
          range: 1,
          aoeRadius: 0,
          damage: 45,
          damageType: "PHYSICAL",
          hitPct: 95,
          footprintRadius: 0,
        }),
      ],
      rngMode: "FORCE_HIT",
    });
    expect(outHassan.npcs.find((n) => n.npcId === "npc_zab")?.alive).toBe(false);

    // 3) Lancelot Knight of Owner (Lamppost BASIC + SKILL_4 Crushing Blow)
    const lancelot = createTestPlayer("p1", "Kariya", "kariya", "lancelot", { x: 13, y: 15, z: 0 });
    lancelot.knightOfOwnerMode = "LAMPPOST";
    lancelot.knightOfOwnerTurns = 2;
    lancelot.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetEntityId: "civ_npc_lamppost",
    };
    const npcLamppost = createTestNpc("npc_lamppost", "Lamppost Victim", { x: 15, y: 15, z: 0 });
    const outLamppost = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 8,
      trigger: "TIMER_EXPIRED",
      players: [lancelot, dummy],
      npcs: [npcLamppost],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(outLamppost.npcs.find((n) => n.npcId === "npc_lamppost")?.alive).toBe(false);

    const lancelot2 = createTestPlayer("p1", "Kariya", "kariya", "lancelot", { x: 14, y: 15, z: 0 });
    lancelot2.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_4",
      targetTile: { x: 15, y: 15, z: 0 },
    };
    const npcCrushing = createTestNpc("npc_crushing", "Crushing Victim", { x: 15, y: 15, z: 0 });
    const outCrushing = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 8,
      trigger: "TIMER_EXPIRED",
      players: [lancelot2, dummy],
      npcs: [npcCrushing],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(outCrushing.npcs.find((n) => n.npcId === "npc_crushing")?.alive).toBe(false);
  });

  it("kills NPCs via generic AoE, Line, and Single-Target attacks, while respecting Church immunity", () => {
    const artoria = createTestPlayer("p1", "Kiritsugu", "kiritsugu", "artoria", {
      x: 13,
      y: 15,
      z: 0,
    });
    artoria.invisibleAirActive = false;
    const dummy = createTestPlayer("p2", "Dummy", "kirei", "hassan", { x: 2, y: 2, z: 0 });

    // Line NP (Excalibur)
    artoria.pendingServantAction = {
      actor: "SERVANT",
      slot: "NP",
      targetTile: { x: 18, y: 15, z: 0 },
    };
    const npcLine = createTestNpc("npc_line", "Line Victim", { x: 16, y: 15, z: 0 });
    const outLine = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 8,
      trigger: "TIMER_EXPIRED",
      players: [artoria, dummy],
      npcs: [npcLine],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(outLine.npcs.find((n) => n.npcId === "npc_line")?.alive).toBe(false);

    // Church safe zone immunity
    const cityMap = createCityMap("A");
    const church = cityMap.buildings.find((b) => b.shopType === "CHURCH")!;
    const churchCenter = {
      x: Math.floor(church.x + church.width / 2),
      y: Math.floor(church.y + church.height / 2),
      z: 0 as const,
    };
    expect(isInsideChurchBuilding(cityMap, churchCenter)).toBe(true);
    const attackerNearChurch = createTestPlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", churchCenter);
    attackerNearChurch.pendingServantAction = {
      actor: "SERVANT",
      slot: "NP",
      targetTile: churchCenter,
    };
    const churchNpc = createTestNpc("npc_church", "Church Civilian", churchCenter);
    const outChurch = resolveCombatTurn({
      map: cityMap,
      turnNumber: 4,
      day: 1,
      turnInDay: 8,
      trigger: "TIMER_EXPIRED",
      players: [attackerNearChurch, dummy],
      npcs: [churchNpc],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(outChurch.npcs.find((n) => n.npcId === "npc_church")?.alive).toBe(true);
    expect(outChurch.killedNpcs).toHaveLength(0);
  });

  it("feeds Newspaper Stand obituaries without leaking NPC vs Master identity, and enforces Daytime Secrecy witness LOS", () => {
    const dummy = createTestPlayer("p2", "Dummy", "kirei", "hassan", { x: 2, y: 2, z: 0 });

    // 1) Isolated NPC kill during DAY (turnInDay = 2): dead NPC does NOT count as witness to its own death
    const isolatedAttacker = createTestPlayer(
      "p1",
      "Kiritsugu",
      "kiritsugu",
      "artoria",
      { x: 14, y: 15, z: 0 },
    );
    isolatedAttacker.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetTile: { x: 15, y: 15, z: 0 },
      targetEntityId: "civ_npc_isolated",
    };
    const isolatedNpc = createTestNpc("npc_isolated", "Isolated Citizen", { x: 15, y: 15, z: 0 });
    const outIsolated = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 2, // DAY
      trigger: "TIMER_EXPIRED",
      players: [isolatedAttacker, dummy],
      npcs: [isolatedNpc],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(outIsolated.npcs.find((n) => n.npcId === "npc_isolated")?.alive).toBe(false);
    expect(outIsolated.killedNpcs).toHaveLength(1);
    expect(outIsolated.killedNpcs[0].fullName).toBe("Isolated Citizen");
    expect(outIsolated.daytimeBreaches).toHaveLength(0);
    expect(outIsolated.players.find((p) => p.playerId === "p1")?.daytimeOffenses ?? 0).toBe(0);

    // Redaction check: ATTACK_BYSTANDER log for a third-party viewer does not leak Master/NPC identity
    const redactedLog = redactTurnLogForViewer({
      baseLog: outIsolated.log,
      events: outIsolated.events,
      viewer: dummy,
      players: outIsolated.players.map((p) => {
        const sDef = FATE_ZERO_SERVANTS.find((s) => s.id === p.servantId)!;
        return {
          playerId: p.playerId,
          displayName: p.displayName,
          servantClass: sDef.servantClass,
          servantTrueName: sDef.trueName,
        };
      }),
      notebookByTargetId: new Map(),
      map,
    });
    const phase4Details = redactedLog.phases.find((p) => p.phase === 4)?.details ?? [];
    const combinedRedacted = phase4Details.join(" ").toLowerCase();
    expect(combinedRedacted).not.toContain("master");
    expect(combinedRedacted).not.toContain("npc");

    // 2) Witnessed NPC kill during DAY: another living civilian with LOS breaks secrecy
    const witnessedAttacker = createTestPlayer(
      "p1",
      "Kiritsugu",
      "kiritsugu",
      "artoria",
      { x: 14, y: 15, z: 0 },
    );
    witnessedAttacker.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetTile: { x: 15, y: 15, z: 0 },
      targetEntityId: "civ_npc_victim",
    };
    const victimNpc = createTestNpc("npc_victim", "Victim Citizen", { x: 15, y: 15, z: 0 });
    const witnessNpc = createTestNpc("npc_witness", "Witness Citizen", { x: 15, y: 12, z: 0 });
    const outWitnessed = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 2, // DAY
      trigger: "TIMER_EXPIRED",
      players: [witnessedAttacker, dummy],
      npcs: [victimNpc, witnessNpc],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(outWitnessed.npcs.find((n) => n.npcId === "npc_victim")?.alive).toBe(false);
    expect(outWitnessed.npcs.find((n) => n.npcId === "npc_witness")?.alive).toBe(true);
    expect(outWitnessed.daytimeBreaches).toHaveLength(1);
    expect(outWitnessed.players.find((p) => p.playerId === "p1")?.daytimeOffenses).toBe(1);
  });
});
