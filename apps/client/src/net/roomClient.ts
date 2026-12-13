import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ClientMessage,
  CombatActorKind,
  DeterministicReactionCheckMode,
  DeterministicRngMode,
  GridCoord,
  MovementMode,
  PendingTransitIntent,
  ProximityChatMessage,
  QueuedCombatAction,
  RoomSnapshot,
  ServerMessage,
  ShopCatalogItemId,
  ShopType,
  TransitMode,
} from "@hgw/shared";

export type ConnectionStatus =
  | "DISCONNECTED"
  | "CONNECTING"
  | "CONNECTED"
  | "RECONNECTING";

export interface ConnectOptions {
  roomCode: string;
  displayName: string;
  masterId: string;
  servantId: string;
  reconnectToken?: string;
}

export interface RecentRoomSession {
  roomCode: string;
  displayName: string;
  masterId: string;
  servantId: string;
  reconnectToken: string;
  savedAt: number;
}

interface StoredSession {
  roomCode: string;
  displayName: string;
  masterId: string;
  servantId: string;
  reconnectToken: string;
}

const SESSION_STORAGE_KEY = "hgw_room_session_v1";
const RECENT_SESSIONS_KEY = "hgw_recent_sessions_v1";
const MAX_RECENT_SESSIONS = 6;

function loadStoredSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

function saveStoredSession(session: StoredSession | null): void {
  try {
    if (!session) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function loadRecentSessions(): RecentRoomSession[] {
  try {
    const raw = localStorage.getItem(RECENT_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RecentRoomSession[]) : [];
  } catch {
    return [];
  }
}

function saveRecentSessions(list: RecentRoomSession[]): void {
  try {
    localStorage.setItem(RECENT_SESSIONS_KEY, JSON.stringify(list.slice(0, MAX_RECENT_SESSIONS)));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Queries the room's HTTP status snapshot (used by the Join tab to disable taken characters).
 */
export async function fetchRoomStatus(roomCode: string): Promise<RoomSnapshot | null> {
  const cleanCode = roomCode.trim().toUpperCase();
  if (!cleanCode) return null;
  try {
    const configuredBase = import.meta.env.VITE_SERVER_HTTP_URL as string | undefined;
    const base = configuredBase ?? "";
    const res = await fetch(`${base}/api/rooms/${encodeURIComponent(cleanCode)}/status`);
    if (!res.ok) return null;
    return (await res.json()) as RoomSnapshot;
  } catch {
    return null;
  }
}

function buildWsUrl(opts: ConnectOptions): string {
  const configuredBase = import.meta.env.VITE_SERVER_WS_URL as string | undefined;
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  const base = configuredBase ?? `${proto}//${window.location.host}`;
  const cleanCode = encodeURIComponent(opts.roomCode.trim().toUpperCase());
  const params = new URLSearchParams({
    name: opts.displayName.trim() || "Master",
    masterId: opts.masterId,
    servantId: opts.servantId,
  });
  if (opts.reconnectToken?.trim()) {
    params.set("token", opts.reconnectToken.trim());
  }
  return `${base}/api/rooms/${cleanCode}/ws?${params.toString()}`;
}

/**
 * React hook managing the WebSocket lifecycle against MatchRoomDO:
 * - Same-origin Vite proxy (/api/rooms/:code/ws -> Wrangler 8787)
 * - Per-tab sessionStorage persistence for F5 reload recovery
 * - Automatic exponential-backoff reconnect on unexpected drops
 * - Periodic PING/PONG latency tracking
 */
export function useRoomClient() {
  const [status, setStatus] = useState<ConnectionStatus>("DISCONNECTED");
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [reconnectToken, setReconnectToken] = useState<string | null>(null);
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [rawLastSnapshotJson, setRawLastSnapshotJson] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ProximityChatMessage[]>([]);
  const [recentSessions, setRecentSessions] = useState<RecentRoomSession[]>(() =>
    loadRecentSessions(),
  );

  const wsRef = useRef<WebSocket | null>(null);
  const playerIdRef = useRef<string | null>(null);
  const connectOptsRef = useRef<ConnectOptions | null>(null);
  const intentionalCloseRef = useRef(false);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);

  const upsertRecentSession = useCallback((entry: RecentRoomSession) => {
    setRecentSessions((prev) => {
      const filtered = prev.filter(
        (s) => !(s.roomCode === entry.roomCode && s.reconnectToken === entry.reconnectToken),
      );
      const next = [entry, ...filtered].slice(0, MAX_RECENT_SESSIONS);
      saveRecentSessions(next);
      return next;
    });
  }, []);

  const removeRecentSession = useCallback((roomCode: string, token: string) => {
    setRecentSessions((prev) => {
      const next = prev.filter(
        (s) => !(s.roomCode === roomCode && s.reconnectToken === token),
      );
      saveRecentSessions(next);
      return next;
    });
  }, []);

  const clearError = useCallback(() => {
    setLastError(null);
  }, []);

  const clearTimers = () => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  };

  const sendMessage = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(msg));
    return true;
  }, []);

  const openSocket = useCallback(
    (opts: ConnectOptions, isRetry = false) => {
      clearTimers();
      intentionalCloseRef.current = false;
      connectOptsRef.current = opts;
      setLastError(null);
      setStatus(isRetry ? "RECONNECTING" : "CONNECTING");

      if (wsRef.current) {
        intentionalCloseRef.current = true;
        wsRef.current.close();
        intentionalCloseRef.current = false;
      }

      const ws = new WebSocket(buildWsUrl(opts));
      wsRef.current = ws;
      let receivedServerError = false;

      ws.onopen = () => {
        reconnectAttemptRef.current = 0;
        setStatus("CONNECTED");
        ws.send(JSON.stringify({ type: "PING", sentAt: Date.now() } satisfies ClientMessage));
      };

      ws.onmessage = (event) => {
        if (typeof event.data !== "string") return;
        let msg: ServerMessage;
        try {
          msg = JSON.parse(event.data) as ServerMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case "WELCOME": {
            playerIdRef.current = msg.playerId;
            setPlayerId(msg.playerId);
            setReconnectToken(msg.reconnectToken);
            setSnapshot(msg.snapshot);
            setRawLastSnapshotJson(JSON.stringify(msg.snapshot, null, 2));

            const me = msg.snapshot.players.find((p) => p.playerId === msg.playerId);
            const resolvedDisplayName = me?.displayName ?? opts.displayName;
            const resolvedMasterId = me?.masterId ?? opts.masterId;
            const resolvedServantId = me?.servantId ?? opts.servantId;

            const updatedOpts: ConnectOptions = {
              roomCode: msg.roomCode,
              displayName: resolvedDisplayName,
              masterId: resolvedMasterId,
              servantId: resolvedServantId,
              reconnectToken: msg.reconnectToken,
            };
            connectOptsRef.current = updatedOpts;
            saveStoredSession({
              roomCode: msg.roomCode,
              displayName: resolvedDisplayName,
              masterId: resolvedMasterId,
              servantId: resolvedServantId,
              reconnectToken: msg.reconnectToken,
            });
            upsertRecentSession({
              roomCode: msg.roomCode,
              displayName: resolvedDisplayName,
              masterId: resolvedMasterId,
              servantId: resolvedServantId,
              reconnectToken: msg.reconnectToken,
              savedAt: Date.now(),
            });
            return;
          }
          case "ROOM_SNAPSHOT": {
            setSnapshot(msg.snapshot);
            setRawLastSnapshotJson(JSON.stringify(msg.snapshot, null, 2));
            const myId = playerIdRef.current;
            const curOpts = connectOptsRef.current;
            if (myId && curOpts?.reconnectToken) {
              const me = msg.snapshot.players.find((p) => p.playerId === myId);
              if (me) {
                const nextOpts: ConnectOptions = {
                  ...curOpts,
                  displayName: me.displayName,
                  masterId: me.masterId,
                  servantId: me.servantId,
                };
                connectOptsRef.current = nextOpts;
                saveStoredSession({
                  roomCode: msg.snapshot.roomCode,
                  displayName: me.displayName,
                  masterId: me.masterId,
                  servantId: me.servantId,
                  reconnectToken: curOpts.reconnectToken,
                });
                upsertRecentSession({
                  roomCode: msg.snapshot.roomCode,
                  displayName: me.displayName,
                  masterId: me.masterId,
                  servantId: me.servantId,
                  reconnectToken: curOpts.reconnectToken,
                  savedAt: Date.now(),
                });
              }
            }
            return;
          }
          case "PONG": {
            setPingMs(Math.max(1, Date.now() - msg.sentAt));
            return;
          }
          case "CHAT_MESSAGE": {
            setChatMessages((prev) => [...prev.slice(-79), msg.message]);
            return;
          }
          case "ERROR": {
            receivedServerError = true;
            setLastError(msg.message);
            return;
          }
        }
      };

      ws.onclose = (event) => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (intentionalCloseRef.current) {
          setStatus("DISCONNECTED");
          return;
        }

        // Room closed cleanly via Dev End Match (4010): wipe local session & recent room history
        if (event.code === 4010) {
          const closedRoomCode = connectOptsRef.current?.roomCode;
          clearTimers();
          connectOptsRef.current = null;
          playerIdRef.current = null;
          setStatus("DISCONNECTED");
          setPingMs(null);
          setSnapshot(null);
          setRawLastSnapshotJson(null);
          setChatMessages([]);
          setPlayerId(null);
          setReconnectToken(null);
          setLastError(null);
          saveStoredSession(null);
          if (closedRoomCode) {
            setRecentSessions((prev) => {
              const next = prev.filter((s) => s.roomCode !== closedRoomCode);
              saveRecentSessions(next);
              return next;
            });
          }
          if (window.location.search) {
            window.history.replaceState({}, "", window.location.pathname);
          }
          return;
        }

        // Deterministic server rejections (4001 replaced, 4003 full, 4004 invalid token, 4009 duplicate pick)
        if (event.code >= 4000 && event.code <= 4099) {
          setStatus("DISCONNECTED");
          if (event.code !== 4001) {
            connectOptsRef.current = null;
          }
          if (!receivedServerError && event.reason) {
            setLastError(event.reason);
          }
          return;
        }

        // Unexpected drop: schedule automatic reconnect with saved token
        const savedOpts = connectOptsRef.current;
        if (savedOpts && reconnectAttemptRef.current < 5) {
          const delayMs = Math.min(4000, 600 * 2 ** reconnectAttemptRef.current);
          reconnectAttemptRef.current += 1;
          setStatus("RECONNECTING");
          reconnectTimerRef.current = window.setTimeout(() => {
            openSocket(savedOpts, true);
          }, delayMs);
        } else {
          setStatus("DISCONNECTED");
        }
      };

      ws.onerror = () => {
        if (!receivedServerError) {
          setLastError("WebSocket connection error — verify Wrangler server is running on port 8787");
        }
      };
    },
    [upsertRecentSession],
  );

  const connect = useCallback(
    (opts: ConnectOptions) => {
      reconnectAttemptRef.current = 0;
      openSocket(opts, false);
    },
    [openSocket],
  );

  const disconnect = useCallback((clearSession = true) => {
    clearTimers();
    intentionalCloseRef.current = true;
    reconnectAttemptRef.current = 0;
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setStatus("DISCONNECTED");
    setPingMs(null);
    if (clearSession) {
      connectOptsRef.current = null;
      playerIdRef.current = null;
      setSnapshot(null);
      setRawLastSnapshotJson(null);
      setChatMessages([]);
      setPlayerId(null);
      setReconnectToken(null);
      saveStoredSession(null);
    }
  }, []);

  /**
   * Simulates an abrupt network drop and automatically restores via reconnectToken.
   */
  const simulateDropAndReconnect = useCallback(() => {
    const ws = wsRef.current;
    const savedOpts = connectOptsRef.current;
    if (!ws || !savedOpts) return;
    intentionalCloseRef.current = false;
    ws.close();
  }, []);

  // Periodic latency heartbeat while connected
  useEffect(() => {
    if (status !== "CONNECTED") return;
    const timer = window.setInterval(() => {
      sendMessage({ type: "PING", sentAt: Date.now() });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [status, sendMessage]);

  // Auto-restore session from URL (?room=CODE&token=TOKEN) or tab sessionStorage on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get("room")?.trim().toUpperCase();
    const urlToken = params.get("token")?.trim();
    const stored = loadStoredSession();

    if (urlRoom && urlToken) {
      openSocket(
        {
          roomCode: urlRoom,
          displayName: stored?.displayName ?? "Reconnected Master",
          masterId: stored?.masterId ?? "kiritsugu",
          servantId: stored?.servantId ?? "artoria",
          reconnectToken: urlToken,
        },
        false,
      );
      return;
    }

    if (stored && (!urlRoom || stored.roomCode === urlRoom)) {
      openSocket(stored, false);
    }

    return () => {
      clearTimers();
      intentionalCloseRef.current = true;
      wsRef.current?.close();
    };
  }, [openSocket]);

  return {
    status,
    snapshot,
    playerId,
    reconnectToken,
    pingMs,
    lastError,
    rawLastSnapshotJson,
    chatMessages,
    recentSessions,
    removeRecentSession,
    clearError,
    connect,
    disconnect,
    simulateDropAndReconnect,
    sendMove: (pos: GridCoord) => sendMessage({ type: "MOVE_UNIT", pos }),
    sendLoadout: (masterId: string, servantId: string) =>
      sendMessage({ type: "SELECT_LOADOUT", masterId, servantId }),
    sendStartMatch: () => sendMessage({ type: "START_MATCH" }),
    sendTurnIntent: (
      path: GridCoord[],
      sprint: boolean,
      stairTarget?: GridCoord | null,
      transitTarget?: PendingTransitIntent | null,
    ) =>
      sendMessage({
        type: "SET_TURN_INTENT",
        path,
        sprint,
        stairTarget: stairTarget ?? null,
        transitTarget: transitTarget ?? null,
      }),
    sendReady: (ready: boolean) => sendMessage({ type: "SET_READY", ready }),
    sendDebugSetTimerPaused: (paused: boolean) =>
      sendMessage({ type: "DEBUG_SET_TIMER_PAUSED", paused }),
    sendDebugForceResolve: () => sendMessage({ type: "DEBUG_FORCE_RESOLVE_TURN" }),
    sendDebugSetMovementMode: (mode: MovementMode, targetPlayerId?: string) =>
      sendMessage({ type: "DEBUG_SET_MOVEMENT_MODE", mode, targetPlayerId }),
    sendDebugSetGmHighlight: (enabled: boolean) =>
      sendMessage({ type: "DEBUG_SET_GM_HIGHLIGHT", enabled }),
    sendToggleServantMaterialize: (materialized: boolean) =>
      sendMessage({ type: "TOGGLE_SERVANT_MATERIALIZE", materialized }),
    sendChat: (text: string) => sendMessage({ type: "SEND_CHAT", text }),
    sendDebugSetNotebookProgress: (
      targetSlotIndex: number,
      progress: { masterPts?: number; servantPts?: number; basePts?: number },
    ) =>
      sendMessage({
        type: "DEBUG_SET_NOTEBOOK_PROGRESS",
        targetSlotIndex,
        ...progress,
      }),
    sendServantMoveIntent: (path: GridCoord[], stairTarget?: GridCoord | null) =>
      sendMessage({
        type: "SET_SERVANT_MOVE_INTENT",
        path,
        stairTarget: stairTarget ?? null,
      }),
    sendCombatAction: (
      actor: CombatActorKind,
      action: QueuedCombatAction | null,
    ) => sendMessage({ type: "SET_COMBAT_ACTION", actor, action }),
    sendSleepState: (sleeping: boolean, healServant?: boolean) =>
      sendMessage({
        type: "SET_SLEEP_STATE",
        sleeping,
        ...(healServant !== undefined ? { healServant } : {}),
      }),
    sendAcceptChurchContract: (contractId: string) =>
      sendMessage({ type: "ACCEPT_CHURCH_CONTRACT", contractId }),
    sendIdentifyServant: (targetSlotIndex: number) =>
      sendMessage({ type: "IDENTIFY_SERVANT", targetSlotIndex }),
    sendDebugRefillResources: (targetAll = false) =>
      sendMessage({ type: "DEBUG_REFILL_RESOURCES", targetAll }),
    sendDebugResetCooldowns: (targetAll = false) =>
      sendMessage({ type: "DEBUG_RESET_COOLDOWNS", targetAll }),
    sendDebugSetRngMode: (mode: DeterministicRngMode) =>
      sendMessage({ type: "DEBUG_SET_RNG_MODE", mode }),
    sendDebugSetReactionCheckMode: (mode: DeterministicReactionCheckMode) =>
      sendMessage({ type: "DEBUG_SET_REACTION_CHECK_MODE", mode }),
    sendDebugResetInvestigationStreak: (targetAll = false) =>
      sendMessage({ type: "DEBUG_RESET_INVESTIGATION_STREAK", targetAll }),
    sendReturnToLobby: () => sendMessage({ type: "RETURN_TO_LOBBY" }),
    sendDebugToggleDayNight: () => sendMessage({ type: "DEBUG_TOGGLE_DAY_NIGHT" }),
    sendDebugAdvanceDay: () => sendMessage({ type: "DEBUG_ADVANCE_DAY" }),
    sendDebugSpawnDummy: (remove = false, masterId?: string, servantMaterialized?: boolean) =>
      sendMessage({
        type: "DEBUG_SPAWN_DUMMY",
        remove,
        ...(masterId ? { masterId } : {}),
        ...(servantMaterialized !== undefined ? { servantMaterialized } : {}),
      }),
    sendDebugTeleportSector: (sectorId: number, moveServant = true) =>
      sendMessage({ type: "DEBUG_TELEPORT_SECTOR", sectorId, moveServant }),
    sendDebugJumpNearestStation: (mode?: TransitMode, moveServant = true) =>
      sendMessage({ type: "DEBUG_JUMP_NEAREST_STATION", mode, moveServant }),
    sendDebugSetMapPreset: (preset: "A" | "B" | "C" | "RANDOM") =>
      sendMessage({ type: "DEBUG_SET_MAP_PRESET", preset }),
    sendDebugSetBoundedLevel: (
      level: 0 | 1 | 2 | 3 | 4,
      targetSlotIndex?: number,
      bruteForce?: boolean,
      buildingId?: string,
    ) =>
      sendMessage({
        type: "DEBUG_SET_BOUNDED_LEVEL",
        level,
        ...(targetSlotIndex !== undefined ? { targetSlotIndex } : {}),
        ...(bruteForce ? { bruteForce: true } : {}),
        ...(buildingId ? { buildingId } : {}),
      }),
    sendDebugGrantBoundedKits: () => sendMessage({ type: "DEBUG_GRANT_BOUNDED_KITS" }),
    sendDebugTeleportBaseEligible: (moveServant = true) =>
      sendMessage({ type: "DEBUG_TELEPORT_BASE_ELIGIBLE", moveServant }),
    sendDebugTriggerNightBaseRoll: () =>
      sendMessage({ type: "DEBUG_TRIGGER_NIGHT_BASE_ROLL" }),
    sendDebugRefillSeals: (targetAll = false) =>
      sendMessage({ type: "DEBUG_REFILL_SEALS", targetAll }),
    sendDebugTriggerAntiCampingContract: (targetSlotIndex?: number) =>
      sendMessage({
        type: "DEBUG_TRIGGER_ANTI_CAMPING_CONTRACT",
        ...(targetSlotIndex !== undefined ? { targetSlotIndex } : {}),
      }),
    sendDebugSimulateSleepAmbush: (targetSlotIndex?: number) =>
      sendMessage({
        type: "DEBUG_SIMULATE_SLEEP_AMBUSH",
        ...(targetSlotIndex !== undefined ? { targetSlotIndex } : {}),
      }),
    sendDebugTeleportChurch: (moveServant = true) =>
      sendMessage({ type: "DEBUG_TELEPORT_CHURCH", moveServant }),
    sendDebugTeleportHotel: (moveServant = true) =>
      sendMessage({ type: "DEBUG_TELEPORT_HOTEL", moveServant }),
    sendDebugKillNearbyNpc: () => sendMessage({ type: "DEBUG_KILL_NEARBY_NPC" }),
    sendDebugPublishNewspaperNow: () => sendMessage({ type: "DEBUG_PUBLISH_NEWSPAPER_NOW" }),
    sendShopPurchase: (opts: {
      shopType: ShopType;
      itemId: ShopCatalogItemId;
      targetSectorId?: number;
      targetSlotIndex?: number;
      dossierBar?: "MASTER" | "SERVANT";
    }) =>
      sendMessage({
        type: "SHOP_PURCHASE",
        ...opts,
      }),
    sendShopPawnItem: (kind: "WEAPON" | "CONSUMABLE" | "MOBILITY_GEAR", itemId: string) =>
      sendMessage({ type: "SHOP_PAWN_ITEM", kind, itemId }),
    sendPickupGroundLoot: (dropId: string) =>
      sendMessage({ type: "PICKUP_GROUND_LOOT", dropId }),
    sendDebugAddYen: (amount = 1000) =>
      sendMessage({ type: "DEBUG_ADD_YEN", amount }),
    sendDebugGrantAllItems: () => sendMessage({ type: "DEBUG_GRANT_ALL_ITEMS" }),
    sendDebugTeleportShop: (shopType: ShopType, moveServant = true) =>
      sendMessage({ type: "DEBUG_TELEPORT_SHOP", shopType, moveServant }),
    sendDebugRerollBlackMarket: () =>
      sendMessage({ type: "DEBUG_REROLL_BLACK_MARKET" }),
    sendDebugGrantBlackMarketItem: (itemId: ShopCatalogItemId) =>
      sendMessage({ type: "DEBUG_GRANT_BLACK_MARKET_ITEM", itemId }),
    sendDebugSpawnFootprintTrails: (revealNow = true) =>
      sendMessage({ type: "DEBUG_SPAWN_FOOTPRINT_TRAILS", revealNow }),
    sendDebugSwapMaster: (masterId: string) =>
      sendMessage({ type: "DEBUG_SWAP_MASTER", masterId }),
    sendDebugSwapServant: (servantId: string) =>
      sendMessage({ type: "DEBUG_SWAP_SERVANT", servantId }),
    sendDebugFillServantMana: () => sendMessage({ type: "DEBUG_FILL_SERVANT_MANA" }),
    sendDebugRefillBlackKeys: () =>
      sendMessage({ type: "DEBUG_REFILL_BLACK_KEYS" }),
    sendDebugGrantManaJewels: () =>
      sendMessage({ type: "DEBUG_GRANT_MANA_JEWELS" }),
    sendDebugDrainServantMana: (amount = 200) =>
      sendMessage({ type: "DEBUG_DRAIN_SERVANT_MANA", amount }),
    sendSpySwarmIntent: (path: GridCoord[], tailEntityId?: string | null) =>
      sendMessage({ type: "SET_SPY_SWARM_INTENT", path, tailEntityId: tailEntityId ?? null }),
    sendDebugDrainMasterMana: (amount?: number) =>
      sendMessage({ type: "DEBUG_DRAIN_MASTER_MANA", amount }),
    sendDebugSpawnNearbyNpc: () => sendMessage({ type: "DEBUG_SPAWN_NEARBY_NPC" }),
    sendDebugDamageDummy: () => sendMessage({ type: "DEBUG_DAMAGE_DUMMY" }),
    sendDebugEndMatch: () => sendMessage({ type: "DEBUG_END_MATCH" }),
  };
}
