import { describe, expect, it } from "vitest";
import {
  CIVILIAN_APPEARANCES,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  computeMasterDerived,
  computeServantDerived,
  type LobbySlotSummary,
  type PublicRoomListing,
  type RoomStatus,
  type ServantDefinition,
} from "../index.js";

const MAX_PLAYERS_PER_ROOM = 7;

interface SimulatedLobbyPlayer {
  playerId: string;
  reconnectToken: string;
  displayName: string;
  masterId: string;
  servantId: string;
  appearanceId: string;
  lobbyReady: boolean;
  connected: boolean;
  isBot: boolean;
  servantHpMax: number;
  servantManaMax: number;
}

interface SimulatedRoomState {
  roomCode: string;
  roomName: string;
  isPublic: boolean;
  status: RoomStatus;
  matchStarted: boolean;
  hostPlayerId: string;
  startPhaseEndsAt: number | null;
  turnEndsAt: number | null;
  players: SimulatedLobbyPlayer[];
  introAcks: Set<string>;
}

function rollUniqueRandomServants(
  count: number,
  rng: () => number = Math.random,
): ServantDefinition[] {
  const pool = [...FATE_ZERO_SERVANTS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, Math.min(count, pool.length));
}

function pickUniqueCivilianAppearances(
  count: number,
  rng: () => number = Math.random,
): string[] {
  const pool = CIVILIAN_APPEARANCES.map((a) => a.id);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(pool[i % pool.length]);
  }
  return out;
}

function buildDirectoryRegistrationPayload(
  room: SimulatedRoomState,
  now = Date.now(),
): { action: "register" | "unregister"; payload: PublicRoomListing | { roomCode: string } } {
  const playerCount = room.players.length;
  const host = room.players.find((p) => p.playerId === room.hostPlayerId) ?? room.players[0];
  const shouldRegister =
    room.isPublic &&
    !room.matchStarted &&
    room.status === "LOBBY" &&
    playerCount > 0 &&
    playerCount < MAX_PLAYERS_PER_ROOM;

  if (!shouldRegister) {
    return {
      action: "unregister",
      payload: { roomCode: room.roomCode },
    };
  }

  return {
    action: "register",
    payload: {
      roomCode: room.roomCode,
      roomName: room.roomName,
      hostName: host?.displayName ?? "Host",
      playerCount,
      maxPlayers: MAX_PLAYERS_PER_ROOM,
      status: room.status,
      isPublic: room.isPublic,
      updatedAt: now,
    },
  };
}

function createLobbyRoom(
  roomCode = "HGW-TEST",
  roomName = "Fourth Holy Grail War",
  isPublic = true,
): SimulatedRoomState {
  return {
    roomCode,
    roomName,
    isPublic,
    status: "LOBBY",
    matchStarted: false,
    hostPlayerId: "",
    startPhaseEndsAt: null,
    turnEndsAt: null,
    players: [],
    introAcks: new Set<string>(),
  };
}

function joinRoom(
  room: SimulatedRoomState,
  opts: {
    playerId: string;
    displayName: string;
    masterId?: string;
    reconnectToken?: string;
  },
): { ok: true; player: SimulatedLobbyPlayer } | { ok: false; error: string } {
  if (opts.reconnectToken) {
    const existing = room.players.find((p) => p.reconnectToken === opts.reconnectToken);
    if (!existing) {
      return { ok: false, error: "Invalid or unknown reconnect token for this room." };
    }
    existing.connected = true;
    return { ok: true, player: existing };
  }

  if (room.matchStarted || room.status !== "LOBBY") {
    return {
      ok: false,
      error: "Match has already started — reconnect with your session token from the Main Menu.",
    };
  }

  if (room.players.length >= MAX_PLAYERS_PER_ROOM) {
    return { ok: false, error: "Room is full (max 7 Masters)." };
  }

  const takenMasters = new Set(room.players.map((p) => p.masterId));
  const chosenMaster =
    opts.masterId &&
    FATE_ZERO_MASTERS.some((m) => m.id === opts.masterId) &&
    !takenMasters.has(opts.masterId)
      ? opts.masterId
      : (FATE_ZERO_MASTERS.find((m) => !takenMasters.has(m.id))?.id ?? FATE_ZERO_MASTERS[0].id);

  const placeholderServant = FATE_ZERO_SERVANTS[0];
  const sDerived = computeServantDerived(placeholderServant.stats, placeholderServant);
  const player: SimulatedLobbyPlayer = {
    playerId: opts.playerId,
    reconnectToken: `tok_${opts.playerId}`,
    displayName: opts.displayName.trim().slice(0, 24) || "Master",
    masterId: chosenMaster,
    servantId: placeholderServant.id,
    appearanceId: CIVILIAN_APPEARANCES[0].id,
    lobbyReady: false,
    connected: true,
    isBot: false,
    servantHpMax: sDerived.hpMax,
    servantManaMax: sDerived.manaMax,
  };
  room.players.push(player);
  if (!room.hostPlayerId) room.hostPlayerId = player.playerId;
  return { ok: true, player };
}

function updateLobbyProfile(
  room: SimulatedRoomState,
  playerId: string,
  patch: { displayName?: string; masterId?: string; roomName?: string },
): { ok: true } | { ok: false; error: string } {
  if (room.matchStarted || room.status !== "LOBBY") {
    return { ok: false, error: "Cannot edit lobby profile after the match has started." };
  }
  const player = room.players.find((p) => p.playerId === playerId);
  if (!player) return { ok: false, error: "Player not found." };
  if (player.lobbyReady) {
    return {
      ok: false,
      error: "Unready first before editing your Display Name or Master archetype.",
    };
  }

  if (patch.masterId !== undefined) {
    if (!FATE_ZERO_MASTERS.some((m) => m.id === patch.masterId)) {
      return { ok: false, error: "Unknown Master archetype." };
    }
    const conflict = room.players.some(
      (p) => p.playerId !== playerId && p.masterId === patch.masterId,
    );
    if (conflict) {
      return { ok: false, error: "Selected Master archetype is already taken by another player." };
    }
    player.masterId = patch.masterId;
  }

  if (patch.displayName !== undefined) {
    player.displayName = patch.displayName.trim().slice(0, 24) || "Master";
  }

  if (patch.roomName !== undefined && room.hostPlayerId === playerId) {
    room.roomName = patch.roomName.trim().slice(0, 40) || `Room ${room.roomCode}`;
  }

  return { ok: true };
}

function setLobbyReady(
  room: SimulatedRoomState,
  playerId: string,
  ready: boolean,
): { ok: true } | { ok: false; error: string } {
  if (room.matchStarted || room.status !== "LOBBY") {
    return { ok: false, error: "Ready state is locked after match start." };
  }
  const player = room.players.find((p) => p.playerId === playerId);
  if (!player) return { ok: false, error: "Player not found." };
  player.lobbyReady = ready;
  return { ok: true };
}

function fillLobbyBots(room: SimulatedRoomState): number {
  if (room.matchStarted || room.status !== "LOBBY") return 0;
  const takenMasters = new Set(room.players.map((p) => p.masterId));
  const freeMasters = FATE_ZERO_MASTERS.filter((m) => !takenMasters.has(m.id));
  let added = 0;
  for (const m of freeMasters) {
    if (room.players.length >= MAX_PLAYERS_PER_ROOM) break;
    const placeholder = FATE_ZERO_SERVANTS[0];
    const sd = computeServantDerived(placeholder.stats, placeholder);
    room.players.push({
      playerId: `bot_${m.id}`,
      reconnectToken: `bot_tok_${m.id}`,
      displayName: `Bot (${m.canonName})`,
      masterId: m.id,
      servantId: placeholder.id,
      appearanceId: CIVILIAN_APPEARANCES[0].id,
      lobbyReady: true,
      connected: true,
      isBot: true,
      servantHpMax: sd.hpMax,
      servantManaMax: sd.manaMax,
    });
    added += 1;
  }
  return added;
}

function startLobbyMatch(
  room: SimulatedRoomState,
  actorPlayerId: string,
  now = 1000,
  rng: () => number = Math.random,
): { ok: true } | { ok: false; error: string } {
  if (room.hostPlayerId !== actorPlayerId) {
    return { ok: false, error: "Only the room host can start the match." };
  }
  if (room.matchStarted || room.status !== "LOBBY") {
    return { ok: false, error: "Match has already started." };
  }
  const active = room.players.filter((p) => p.connected || p.isBot);
  if (active.length === 0 || !active.every((p) => p.lobbyReady)) {
    return {
      ok: false,
      error: "All connected players must be Ready before starting the match.",
    };
  }

  const rolledServants = rollUniqueRandomServants(room.players.length, rng);
  const rolledAppearances = pickUniqueCivilianAppearances(room.players.length, rng);

  room.players.forEach((p, idx) => {
    const sDef = rolledServants[idx];
    const sd = computeServantDerived(sDef.stats, sDef);
    p.servantId = sDef.id;
    p.servantHpMax = sd.hpMax;
    p.servantManaMax = sd.manaMax;
    p.appearanceId = rolledAppearances[idx];
  });

  room.matchStarted = true;
  room.status = "LOADING";
  room.startPhaseEndsAt = now + 2000;
  room.introAcks.clear();
  return { ok: true };
}

function advanceIntroSequence(room: SimulatedRoomState, now: number): void {
  if (room.status === "LOADING") {
    room.status = "APPEARANCE_REVEAL";
    room.startPhaseEndsAt = now + 3500;
    room.introAcks.clear();
  } else if (room.status === "APPEARANCE_REVEAL") {
    room.status = "SUMMONING";
    room.startPhaseEndsAt = now + 4500;
    room.introAcks.clear();
  } else if (room.status === "SUMMONING") {
    room.status = "ACTIVE";
    room.startPhaseEndsAt = null;
    room.turnEndsAt = now + 30_000;
    room.introAcks.clear();
  }
}

function returnToLobby(
  room: SimulatedRoomState,
  actorPlayerId: string,
): { ok: true } | { ok: false; error: string } {
  if (room.hostPlayerId !== actorPlayerId) {
    return { ok: false, error: "Only the room host can return to Lobby." };
  }
  if (room.matchStarted) {
    return { ok: false, error: "Cannot return to Lobby after the match has started." };
  }
  room.status = "LOBBY";
  return { ok: true };
}

describe("Subphase 2.4.12 — 7-Slot Waiting Room, Directory Sync & Synchronized Match Start", () => {
  it("enforces Ready lock on Display Name & Master edits and unlocks cleanly on Unready", () => {
    const room = createLobbyRoom("HGW-101", "Fuyuki Test", true);
    const j1 = joinRoom(room, { playerId: "p1", displayName: "Alice", masterId: "kiritsugu" });
    expect(j1.ok).toBe(true);
    const j2 = joinRoom(room, { playerId: "p2", displayName: "Bob", masterId: "kirei" });
    expect(j2.ok).toBe(true);

    // Master uniqueness enforced
    const conflict = updateLobbyProfile(room, "p2", { masterId: "kiritsugu" });
    expect(conflict.ok).toBe(false);

    // Editable before Ready
    expect(updateLobbyProfile(room, "p2", { displayName: "Robert", masterId: "tokiomi" }).ok).toBe(true);
    expect(room.players[1].displayName).toBe("Robert");
    expect(room.players[1].masterId).toBe("tokiomi");

    // Ready locks editing
    expect(setLobbyReady(room, "p2", true).ok).toBe(true);
    const lockedEdit = updateLobbyProfile(room, "p2", { displayName: "Hacker", masterId: "waver" });
    expect(lockedEdit.ok).toBe(false);
    expect(room.players[1].displayName).toBe("Robert");
    expect(room.players[1].masterId).toBe("tokiomi");

    // Unready unlocks editing again
    expect(setLobbyReady(room, "p2", false).ok).toBe(true);
    expect(updateLobbyProfile(room, "p2", { displayName: "Bobby", masterId: "waver" }).ok).toBe(true);
    expect(room.players[1].displayName).toBe("Bobby");
    expect(room.players[1].masterId).toBe("waver");
  });

  it("blocks START_MATCH until Host triggers it with all players Ready, and fills 7/7 slots via bots", () => {
    const room = createLobbyRoom("HGW-202", "Solo Bot Test", true);
    joinRoom(room, { playerId: "host", displayName: "Host", masterId: "kiritsugu" });
    const botsAdded = fillLobbyBots(room);
    expect(botsAdded).toBe(6);
    expect(room.players).toHaveLength(7);

    // Directory should unregister when room hits 7/7 (full)
    expect(buildDirectoryRegistrationPayload(room).action).toBe("unregister");

    // Host is not Ready yet -> START_MATCH rejected
    const notReadyStart = startLobbyMatch(room, "host", 5000);
    expect(notReadyStart.ok).toBe(false);

    // Non-host cannot start even when everyone is Ready
    setLobbyReady(room, "host", true);
    const nonHostStart = startLobbyMatch(room, "bot_kirei", 5000);
    expect(nonHostStart.ok).toBe(false);

    // Host starts cleanly once all 7 slots are Ready
    const hostStart = startLobbyMatch(room, "host", 5000);
    expect(hostStart.ok).toBe(true);
    expect(room.matchStarted).toBe(true);
    expect(room.status).toBe("LOADING");
    expect(buildDirectoryRegistrationPayload(room).action).toBe("unregister");
  });

  it("randomly assigns 7 distinct Servants from the 8-Servant Fate/Zero pool with unique disguises and derived stats", () => {
    expect(FATE_ZERO_SERVANTS).toHaveLength(8);
    const seenServantSets = new Set<string>();

    for (let trial = 0; trial < 25; trial++) {
      const room = createLobbyRoom(`HGW-R${trial}`, "Shuffle Room", false);
      joinRoom(room, { playerId: "host", displayName: "Host", masterId: "kiritsugu" });
      fillLobbyBots(room);
      setLobbyReady(room, "host", true);
      expect(startLobbyMatch(room, "host", 1000).ok).toBe(true);

      const servantIds = room.players.map((p) => p.servantId);
      const appearanceIds = room.players.map((p) => p.appearanceId);
      const masterIds = room.players.map((p) => p.masterId);

      // 7 distinct Servants, 7 distinct Masters, 7 distinct civilian disguises
      expect(new Set(servantIds).size).toBe(7);
      expect(new Set(masterIds).size).toBe(7);
      expect(new Set(appearanceIds).size).toBe(7);

      // Derived pools match assigned Servant
      for (const p of room.players) {
        const sDef = FATE_ZERO_SERVANTS.find((s) => s.id === p.servantId)!;
        const mDef = FATE_ZERO_MASTERS.find((m) => m.id === p.masterId)!;
        const expectedSrv = computeServantDerived(sDef.stats, sDef);
        const expectedMaster = computeMasterDerived(mDef.stats, mDef.passiveFlags);
        expect(p.servantHpMax).toBe(expectedSrv.hpMax);
        expect(p.servantManaMax).toBe(expectedSrv.manaMax);
        expect(expectedMaster.staminaMax).toBeGreaterThan(0);
      }

      seenServantSets.add([...servantIds].sort().join(","));
    }

    // Across 25 independent draws from 8-choose-7, multiple distinct combinations appear
    expect(seenServantSets.size).toBeGreaterThan(1);
  });

  it("runs synchronized LOADING -> APPEARANCE_REVEAL -> SUMMONING -> ACTIVE sequence and enforces post-start locks", () => {
    const room = createLobbyRoom("HGW-303", "Public Grail War", true);
    const hostJoin = joinRoom(room, { playerId: "host", displayName: "Host", masterId: "tokiomi" });
    expect(hostJoin.ok).toBe(true);

    // Public room with 1/7 in LOBBY registers with directory
    const openDir = buildDirectoryRegistrationPayload(room, 10_000);
    expect(openDir.action).toBe("register");
    if (openDir.action === "register") {
      expect((openDir.payload as PublicRoomListing).playerCount).toBe(1);
      expect((openDir.payload as PublicRoomListing).maxPlayers).toBe(7);
      expect((openDir.payload as PublicRoomListing).isPublic).toBe(true);
    }

    // Switching to private unregisters
    room.isPublic = false;
    expect(buildDirectoryRegistrationPayload(room).action).toBe("unregister");
    room.isPublic = true;

    const p2Join = joinRoom(room, { playerId: "p2", displayName: "Rival", masterId: "kayneth" });
    expect(p2Join.ok).toBe(true);

    setLobbyReady(room, "host", true);
    setLobbyReady(room, "p2", true);
    expect(startLobbyMatch(room, "host", 10_000).ok).toBe(true);

    expect(room.status).toBe("LOADING");
    expect(room.startPhaseEndsAt).toBe(12_000);

    // New non-reconnect join is blocked once matchStarted === true
    const blockedJoin = joinRoom(room, { playerId: "late", displayName: "Latecomer" });
    expect(blockedJoin.ok).toBe(false);

    // Reconnect with valid token succeeds even mid-intro/active match
    if (p2Join.ok) {
      p2Join.player.connected = false;
      const reconn = joinRoom(room, {
        playerId: "p2",
        displayName: "Rival",
        reconnectToken: p2Join.player.reconnectToken,
      });
      expect(reconn.ok).toBe(true);
      expect(p2Join.player.connected).toBe(true);
    }

    // RETURN_TO_LOBBY is permanently blocked once matchStarted === true
    expect(returnToLobby(room, "host").ok).toBe(false);

    // Synchronized transitions
    advanceIntroSequence(room, 12_000);
    expect(room.status).toBe("APPEARANCE_REVEAL");
    expect(room.startPhaseEndsAt).toBe(15_500);

    advanceIntroSequence(room, 15_500);
    expect(room.status).toBe("SUMMONING");
    expect(room.startPhaseEndsAt).toBe(20_000);

    advanceIntroSequence(room, 20_000);
    expect(room.status).toBe("ACTIVE");
    expect(room.startPhaseEndsAt).toBeNull();
    expect(room.turnEndsAt).toBe(50_000);

    // Lobby slot summary contract sanity check
    const slots: LobbySlotSummary[] = room.players.map((p, idx) => ({
      slotIndex: idx + 1,
      playerId: p.playerId,
      displayName: p.displayName,
      masterId: p.masterId,
      ready: p.lobbyReady,
      isHost: p.playerId === room.hostPlayerId,
      isSelf: p.playerId === "host",
      connected: p.connected,
      isBot: p.isBot,
    }));
    expect(slots).toHaveLength(2);
    expect(slots[0].isHost).toBe(true);
    expect(slots[0].ready).toBe(true);
  });
});
