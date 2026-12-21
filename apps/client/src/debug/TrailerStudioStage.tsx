import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  createCityMap,
  findShortestPath,
  getNearestWalkableTile,
  getTileAt,
  type ClientTurnReplay,
  type DayPhase,
  type EndgameEscalationState,
  type GridCoord,
  type ProximityChatMessage,
  type RoomSnapshot,
  type SenseMagicPulseRecord,
  type VisibleCivilianEntity,
  type VisibleServantEntity,
} from "@hgw/shared";
import { CityMap3DCanvas } from "../renderer/CityMap3DCanvas.js";
import type { GraphicsQualityPreset } from "../renderer/graphicsQuality.js";
import type {
  LightingPreviewMode,
  MapUnitRenderInfo,
  TargetingPreviewOverlay,
} from "../renderer/mapRendererTypes.js";
import { PixiVfxOverlay } from "../vfx/PixiVfxOverlay.js";
import type {
  FloatingPopupKind,
  FloatingPopupSpec,
  VfxEffectKind,
  VfxTriggerRequest,
} from "../vfx/vfxTypes.js";
import { MatchIntroSequence } from "../ui/MatchIntroSequence.js";
import { BottomActionHud } from "../ui/BottomActionHud.js";
import { InvestigationActionsHud } from "../ui/InvestigationActionsHud.js";
import { ProximityChatHud } from "../ui/ProximityChatHud.js";
import { SectorMapDrawer } from "../ui/SectorMapDrawer.js";
import { HexMagicCircleSvg } from "../ui/MainMenuBackdrop.js";

export type TrailerSceneId =
  | "AERIAL_9_SECTORS"
  | "DAY_SUNSET_NIGHT"
  | "HIDDEN_MASTER_CROWD"
  | "HIDE_IN_PLAIN_SIGHT"
  | "INVESTIGATE_LIFE"
  | "SENSE_MAGIC"
  | "EXPOSED_NOTEBOOK"
  | "SUMMONING"
  | "COMMAND_SKILLS"
  | "COMBAT_ARENA"
  | "OUTPLAY_AMBUSH"
  | "STRIKE_FROM_SHADOWS"
  | "MAKE_ALLIANCES"
  | "GRAIL_WORLD_MAP"
  | "GRAIL_SHOWDOWN";

export interface CinematicCameraState {
  targetX: number;
  targetY: number;
  targetZ: number;
  yaw: number;
  pitch: number;
  distance: number;
  firstPerson?: boolean;
  fov?: number;
}

interface DirectorSectorInfo {
  id: number;
  name: string;
  centerX: number;
  centerZ: number;
}

interface MasterRevealState {
  pos: GridCoord;
  visible: boolean;
  label: string;
}

interface CursorState {
  x: number;
  y: number;
  visible: boolean;
  clicking: boolean;
}

interface HostileBannerState {
  visible: boolean;
  text: string;
}

interface TrailerDirectorApi {
  ready: boolean;
  getSectors: () => DirectorSectorInfo[];
  getHideStreetWalk: () => { startX: number; startZ: number; endX: number; endZ: number; yaw: number };
  getProjectorPos: (coord: GridCoord) => { x: number; y: number } | null;
  getDomRect: (selector: string) => { x: number; y: number; w: number; h: number } | null;
  loadScene: (sceneId: TrailerSceneId) => void;
  setLighting: (mode: LightingPreviewMode) => void;
  setCamera: (cam: CinematicCameraState | null) => void;
  animateCamera: (
    from: CinematicCameraState,
    to: CinematicCameraState,
    durationMs: number,
  ) => Promise<void>;
  setSummonServant: (servantId: string) => void;
  fireVfx: (
    kind: VfxEffectKind,
    origin: GridCoord,
    target: GridCoord,
    popup?: { kind: FloatingPopupKind; text: string; pos?: GridCoord },
  ) => void;
  setRevealReticle: (pos: GridCoord, visible: boolean, label?: string) => void;
  setDossierOpen: (open: boolean) => void;
  setHostileBanner: (visible: boolean, text?: string) => void;
  setCursor: (x: number, y: number, visible?: boolean, clicking?: boolean) => void;
  setTargetingPreview: (preview: TargetingPreviewOverlay | null) => void;
  setSenseMagicPulse: (pulse: SenseMagicPulseRecord | null) => void;
  pushChatMessage: (msg: Omit<ProximityChatMessage, "id" | "timestamp">) => void;
  setMasterPos: (pos: GridCoord) => void;
  setReplay: (replay: ClientTurnReplay | null) => void;
  setFog: (fogEnabled: boolean, showLos?: boolean) => void;
  setRevealedAttacker: (show: boolean) => void;
  setSectorBadge: (text: string | null) => void;
}

declare global {
  interface Window {
    __TRAILER_DIRECTOR__?: TrailerDirectorApi;
  }
}

const APPEARANCES = [
  "civ_salaryman_1",
  "civ_student_1",
  "civ_woman_1",
  "civ_elder_1",
  "civ_youth_1",
  "civ_woman_2",
  "civ_salaryman_2",
  "civ_student_2",
  "civ_artisan_1",
  "civ_clerk_1",
  "civ_woman_3",
  "civ_youth_2",
];

function nearWalkable(
  map: ReturnType<typeof createCityMap>,
  x: number,
  y: number,
  z: 0 | 1 | 2 | -1 = 0,
): GridCoord {
  return getNearestWalkableTile(map, { x, y, z }, 14);
}

function walkPathNear(
  map: ReturnType<typeof createCityMap>,
  origin: GridCoord,
  dx: number,
  dy: number,
): GridCoord[] {
  const goal = nearWalkable(map, origin.x + dx, origin.y + dy, origin.z);
  const path = findShortestPath(map, origin, goal, 22);
  if (path && path.length >= 2) return path;
  return [origin, { x: origin.x + Math.sign(dx), y: origin.y, z: origin.z }];
}

function buildCrowdAround(
  map: ReturnType<typeof createCityMap>,
  center: GridCoord,
  count: number,
  seedOffset = 0,
): { civs: VisibleCivilianEntity[]; tracks: ClientTurnReplay["moveTracks"] } {
  const civs: VisibleCivilianEntity[] = [];
  const tracks: ClientTurnReplay["moveTracks"] = [];
  const offsets: Array<[number, number]> = [
    [-2, -1], [2, -1], [-1, 2], [1, 2], [-3, 1], [3, 0], [0, -3], [-4, -2],
    [4, 1], [-2, 4], [2, -4], [5, -2], [-5, 2], [0, 3], [3, 3], [-3, -3],
    [6, 0], [-6, -1], [1, -5], [-1, 5], [4, -4], [-4, 4], [6, 3], [-6, 3],
    [2, 5], [-3, 6], [5, 4], [-5, -4],
  ];
  for (let i = 0; i < Math.min(count, offsets.length); i += 1) {
    const [ox, oy] = offsets[i]!;
    const start = nearWalkable(map, center.x + ox, center.y + oy, center.z);
    const id = `trailer_civ_${seedOffset}_${i}`;
    civs.push({
      publicEntityId: id,
      appearanceId: APPEARANCES[(i + seedOffset) % APPEARANCES.length]!,
      pos: start,
      lastMoveDistance: 3,
      sprintedLastTurn: false,
    });
    const dirSign = i % 2 === 0 ? 1 : -1;
    const dx = i % 3 === 0 ? 4 * dirSign : 1 * dirSign;
    const dy = i % 3 === 0 ? 0 : 4 * dirSign;
    const path = walkPathNear(map, start, dx, dy);
    if (path.length >= 2) {
      tracks.push({ rigKey: `civ:${id}`, path, sprint: false });
    }
  }
  return { civs, tracks };
}

function makeFakeSummonSnapshot(servantId: string): RoomSnapshot {
  const sDef = FATE_ZERO_SERVANTS.find((s) => s.id === servantId) ?? FATE_ZERO_SERVANTS[0]!;
  const mDef = FATE_ZERO_MASTERS[0]!;
  return {
    roomCode: "HGW-TRAILER",
    status: "SUMMONING",
    hostPlayerId: "trailer-p1",
    players: [
      {
        playerId: "trailer-p1",
        displayName: "Kiritsugu",
        masterId: mDef.id,
        servantId: sDef.id,
        appearanceId: "civ_salaryman_1",
        connected: true,
        ready: true,
        eliminated: false,
        pos: { x: 40, y: 40, z: 0 },
        servantPos: { x: 41, y: 40, z: 0 },
        servantMaterialized: true,
        hp: 100,
        hpMax: 100,
        mana: 100,
        manaMax: 100,
        stamina: 100,
        staminaMax: 100,
        yen: 1000,
        commandSeals: 3,
        servantHp: 180,
        servantHpMax: 180,
        servantMana: 100,
        servantManaMax: 100,
        civilianProfile: {
          coverName: "Kenji Sato",
          age: 29,
          job: "Freelance Photographer",
          hobbies: "Night street photography, black coffee",
          appearanceSummary: "Dark coat, calm eyes, quiet demeanor",
        },
      } as unknown as RoomSnapshot["players"][number],
    ],
    matchRoster: [],
    visibleCivilians: [],
    visibleServants: [],
    notebookEntries: [],
    dayNumber: 1,
    dayPhase: "NIGHT",
    clockText: "21:00",
    turnNumber: 1,
    turnPhaseEndsAt: Date.now() + 35000,
    startPhaseEndsAt: Date.now() + 12000,
    readyCount: 1,
    totalCount: 1,
    newsItems: [],
    chatMessages: [],
    groundDrops: [],
    openDoors: [],
    boundedFields: [],
    sealedDoorTiles: [],
    smokeClouds: [],
    scorchedZones: [],
    insectPlagueZones: [],
    ionioiArenas: [],
    profaneRitualZones: [],
    daytimeAlerts: [],
    traps: [],
    summons: [],
    ownMercurySensors: [],
    ownSpySwarm: null,
    ownBugTraps: [],
    visibleFootprints: [],
    reactionNotices: [],
    senseMagicPulse: null,
    activeContracts: [],
  } as unknown as RoomSnapshot;
}

export function TrailerStudioStage() {
  const map = useMemo(() => createCityMap("A"), []);
  const sector1 = map.sectors?.[0];
  const sector6 = map.sectors?.[5] ?? map.sectors?.[0];

  const baseStreet = useMemo(
    () =>
      nearWalkable(
        map,
        (sector1?.centerPoint.x ?? 40) + 1,
        (sector1?.centerPoint.y ?? 40) + 1,
        0,
      ),
    [map, sector1],
  );

  const grailCenter = useMemo(
    () =>
      nearWalkable(
        map,
        sector6?.centerPoint.x ?? 60,
        sector6?.centerPoint.y ?? 60,
        0,
      ),
    [map, sector6],
  );

  // Clean unobstructed straight street corridor for First-Person NPC crowd shot
  const hideStreetWalk = useMemo(() => {
    const isStreetTile = (x: number, y: number) => {
      const k = getTileAt(map, x, y, 0);
      return k === "STREET" || k === "SIDEWALK";
    };
    let best = { startX: baseStreet.x - 2, startZ: baseStreet.y, endX: baseStreet.x + 6, endZ: baseStreet.y, score: -1 };
    const dirs: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let dy = -10; dy <= 10; dy++) {
      for (let dx = -10; dx <= 10; dx++) {
        const sx = baseStreet.x + dx;
        const sy = baseStreet.y + dy;
        if (getTileAt(map, sx, sy, 0) !== "STREET") continue;
        for (const [vx, vy] of dirs) {
          let run = 0;
          for (let step = 0; step < 12; step++) {
            if (isStreetTile(sx + vx * step, sy + vy * step)) run++;
            else break;
          }
          if (run >= 9 && run > best.score) {
            best = { startX: sx, startZ: sy, endX: sx + vx * 8, endZ: sy + vy * 8, score: run };
          }
        }
      }
    }
    const dirX = best.endX - best.startX;
    const dirZ = best.endZ - best.startZ;
    // computeFirstPersonLookTarget uses: look = (pos - sin(yaw)*cos(pitch), ..., pos - cos(yaw)*cos(pitch))
    const yaw = Math.atan2(-dirX, -dirZ);
    return {
      startX: best.startX + 0.5,
      startZ: best.startZ + 0.5,
      endX: best.endX + 0.5,
      endZ: best.endZ + 0.5,
      yaw,
    };
  }, [map, baseStreet]);

  const [sceneId, setSceneId] = useState<TrailerSceneId>("DAY_SUNSET_NIGHT");
  const [lightingMode, setLightingMode] = useState<LightingPreviewMode>("DAY");
  const [dayPhase, setDayPhase] = useState<DayPhase>("DAY");
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQualityPreset>("high");
  const [forceFullBuildings, setForceFullBuildings] = useState(false);
  const [fogEnabled, setFogEnabled] = useState(false);
  const [showLosOverlay, setShowLosOverlay] = useState(false);
  const [showChatRadii, setShowChatRadii] = useState(false);
  const [grailSectorId, setGrailSectorId] = useState<number | null>(null);
  const [summonServantId, setSummonServantId] = useState("artoria");

  const [masterPos, setMasterPos] = useState<GridCoord>(baseStreet);
  const [otherUnits, setOtherUnits] = useState<MapUnitRenderInfo[]>([]);
  const [ownServant, setOwnServant] = useState<{
    pos: GridCoord;
    servantClass: "SABER" | "ARCHER" | "LANCER" | "RIDER" | "CASTER" | "ASSASSIN" | "BERSERKER" | "EXTRA";
    trueName: string;
    servantId: string;
    hp: number;
    hpMax: number;
  } | null>(null);
  const [visibleCivilians, setVisibleCivilians] = useState<VisibleCivilianEntity[]>([]);
  const [visibleServants, setVisibleServants] = useState<VisibleServantEntity[]>([]);
  const [turnReplay, setTurnReplay] = useState<ClientTurnReplay | null>(null);
  const [replaySignal, setReplaySignal] = useState(0);
  const [targetingPreview, setTargetingPreview] = useState<TargetingPreviewOverlay | null>(null);
  const [senseMagicPulse, setSenseMagicPulse] = useState<SenseMagicPulseRecord | null>(null);
  const [showBottomHud, setShowBottomHud] = useState(false);
  const [showInvestigateHud, setShowInvestigateHud] = useState(false);
  const [showProximityChat, setShowProximityChat] = useState(false);
  const [chatMessages, setChatMessages] = useState<ProximityChatMessage[]>([]);
  const [showWorldMapGrail, setShowWorldMapGrail] = useState(false);

  const [vfxList, setVfxList] = useState<VfxTriggerRequest[]>([]);
  const [popups, setPopups] = useState<FloatingPopupSpec[]>([]);
  const [revealReticle, setRevealReticle] = useState<MasterRevealState>({
    pos: baseStreet,
    visible: false,
    label: "HIDDEN MASTER",
  });
  const [dossierOpen, setDossierOpen] = useState(false);
  const [hostileBanner, setHostileBanner] = useState<HostileBannerState>({
    visible: false,
    text: "HOSTILE REVEALED",
  });
  const [cursor, setCursor] = useState<CursorState>({
    x: 960,
    y: 540,
    visible: false,
    clicking: false,
  });
  const [sectorBadge, setSectorBadge] = useState<string | null>(null);
  const [revealedAttacker, setRevealedAttacker] = useState(false);

  const projectorRef = useRef<((pos: GridCoord) => { x: number; y: number } | null) | null>(null);
  const cameraSetterRef = useRef<((cam: CinematicCameraState | null) => void) | null>(null);
  const rafAnimRef = useRef<number | null>(null);
  const vfxIdRef = useRef(1);

  const handleRegisterProjector = useCallback(
    (proj: ((pos: GridCoord) => { x: number; y: number } | null) | null) => {
      projectorRef.current = proj;
    },
    [],
  );

  const handleRegisterCinematicCamera = useCallback(
    (setter: ((cam: CinematicCameraState | null) => void) | null) => {
      cameraSetterRef.current = setter;
    },
    [],
  );

  const applyReplay = useCallback((r: ClientTurnReplay | null) => {
    setTurnReplay(r);
    if (r) setReplaySignal((s) => s + 1);
  }, []);

  const loadScene = useCallback(
    (nextScene: TrailerSceneId) => {
      setSceneId(nextScene);
      setVfxList([]);
      setPopups([]);
      setRevealReticle({ pos: baseStreet, visible: false, label: "HIDDEN MASTER" });
      setDossierOpen(false);
      setHostileBanner({ visible: false, text: "HOSTILE REVEALED" });
      setCursor({ x: 960, y: 540, visible: false, clicking: false });
      setTargetingPreview(null);
      setSenseMagicPulse(null);
      setShowBottomHud(false);
      setShowInvestigateHud(false);
      setShowProximityChat(false);
      setChatMessages([]);
      setShowWorldMapGrail(false);
      setGrailSectorId(null);
      setFogEnabled(false);
      setShowLosOverlay(false);
      setShowChatRadii(false);
      setForceFullBuildings(false);
      setSectorBadge(null);
      setRevealedAttacker(false);
      setOtherUnits([]);
      setOwnServant(null);
      setVisibleServants([]);
      setVisibleCivilians([]);
      applyReplay(null);

      switch (nextScene) {
        case "AERIAL_9_SECTORS": {
          setGraphicsQuality("medium");
          setForceFullBuildings(true);
          setLightingMode("SUNSET");
          setDayPhase("DAY");
          const c = buildCrowdAround(map, baseStreet, 16, 1);
          setVisibleCivilians(c.civs);
          setMasterPos(baseStreet);
          break;
        }
        case "DAY_SUNSET_NIGHT": {
          setGraphicsQuality("high");
          setForceFullBuildings(false);
          setLightingMode("DAY");
          setDayPhase("DAY");
          const c = buildCrowdAround(map, baseStreet, 18, 2);
          setVisibleCivilians(c.civs);
          setMasterPos(baseStreet);
          applyReplay({
            turnNumber: 1,
            durationSec: 4.5,
            moveTracks: c.tracks,
            actionCues: [],
          });
          break;
        }
        case "HIDDEN_MASTER_CROWD": {
          setGraphicsQuality("high");
          setForceFullBuildings(false);
          setLightingMode("NIGHT");
          setDayPhase("NIGHT");
          const targetMasterPos = nearWalkable(map, baseStreet.x + 1, baseStreet.y, 0);
          const c = buildCrowdAround(map, targetMasterPos, 26, 3);
          const rivalId = "hidden_master_target";
          setVisibleCivilians([
            ...c.civs,
            {
              publicEntityId: rivalId,
              appearanceId: "civ_woman_2",
              pos: targetMasterPos,
              lastMoveDistance: 2,
              sprintedLastTurn: false,
            },
          ]);
          setMasterPos(nearWalkable(map, baseStreet.x - 10, baseStreet.y - 8, 0));
          applyReplay({
            turnNumber: 2,
            durationSec: 5.0,
            moveTracks: c.tracks,
            actionCues: [],
          });
          break;
        }
        case "HIDE_IN_PLAIN_SIGHT": {
          setGraphicsQuality("high");
          setForceFullBuildings(false);
          setLightingMode("NIGHT");
          setDayPhase("NIGHT");
          const sx = Math.floor(hideStreetWalk.startX);
          const sy = Math.floor(hideStreetWalk.startZ);
          const ex = Math.floor(hideStreetWalk.endX);
          const ey = Math.floor(hideStreetWalk.endZ);
          const len = Math.max(1, Math.hypot(ex - sx, ey - sy));
          const ux = (ex - sx) / len;
          const uz = (ey - sy) / len;
          const px = -uz;
          const pz = ux;

          const start: GridCoord = { x: sx, y: sy, z: 0 };
          const end: GridCoord = { x: ex, y: ey, z: 0 };
          const walkPath = findShortestPath(map, start, end, 24) ?? [start, end];
          setMasterPos(end);

          // Spawn ~18 NPCs along the sidewalks & 3..10 tiles ahead (NEVER within 2.2 tiles of camera start!)
          const fpCivs: VisibleCivilianEntity[] = [];
          const fpTracks: ClientTurnReplay["moveTracks"] = [];
          for (let i = 0; i < 18; i++) {
            const ahead = 2.8 + (i % 9) * 0.95;
            const side = i % 2 === 0 ? (i % 4 === 0 ? 1.8 : 0.9) : (i % 4 === 1 ? -1.8 : -0.9);
            const rawX = Math.round(sx + ux * ahead + px * side);
            const rawY = Math.round(sy + uz * ahead + pz * side);
            const tilePos = nearWalkable(map, rawX, rawY, 0);
            if (Math.hypot(tilePos.x - sx, tilePos.y - sy) < 2.2) continue;
            const id = `fp_civ_${i}`;
            fpCivs.push({
              publicEntityId: id,
              appearanceId: APPEARANCES[(i + 5) % APPEARANCES.length]!,
              pos: tilePos,
              lastMoveDistance: 3,
              sprintedLastTurn: false,
            });
            const walkSign = i % 3 === 0 ? -1 : 1;
            const destX = Math.round(tilePos.x + ux * 4 * walkSign);
            const destY = Math.round(tilePos.y + uz * 4 * walkSign);
            const path = findShortestPath(map, tilePos, nearWalkable(map, destX, destY, 0), 16);
            if (path && path.length >= 2) {
              fpTracks.push({ rigKey: `civ:${id}`, path, sprint: false });
            }
          }
          setVisibleCivilians(fpCivs);
          applyReplay({
            turnNumber: 3,
            durationSec: 4.5,
            moveTracks: [
              { rigKey: "self_master", path: walkPath, sprint: false },
              ...fpTracks,
            ],
            actionCues: [],
          });
          break;
        }
        case "INVESTIGATE_LIFE": {
          setGraphicsQuality("high");
          setLightingMode("DAY");
          setDayPhase("DAY");
          setShowInvestigateHud(true);
          const npcPos = nearWalkable(map, baseStreet.x + 2, baseStreet.y, 0);
          setMasterPos(baseStreet);
          setVisibleCivilians([
            {
              publicEntityId: "inv_target_npc",
              appearanceId: "civ_salaryman_2",
              pos: npcPos,
              lastMoveDistance: 1,
              sprintedLastTurn: false,
            },
            ...buildCrowdAround(map, baseStreet, 10, 8).civs,
          ]);
          break;
        }
        case "SENSE_MAGIC": {
          setGraphicsQuality("high");
          setLightingMode("NIGHT");
          setDayPhase("NIGHT");
          setShowInvestigateHud(true);
          setMasterPos(baseStreet);
          const c = buildCrowdAround(map, baseStreet, 16, 10);
          setVisibleCivilians(c.civs);
          const pingPos1 = nearWalkable(map, baseStreet.x + 4, baseStreet.y - 2, 0);
          const pingPos2 = nearWalkable(map, baseStreet.x - 5, baseStreet.y + 3, 0);
          setSenseMagicPulse({
            casterPlayerId: "trailer-p1",
            origin: baseStreet,
            range: 10,
            turnNumber: 4,
            detectedCount: 2,
            weakSignatureCount: 0,
            pings: [
              { center: pingPos1, radius: 2, inLos: true },
              { center: pingPos2, radius: 4, inLos: false },
            ],
            message: "A mage has been detected within 10 tiles.",
          });
          break;
        }
        case "EXPOSED_NOTEBOOK": {
          setGraphicsQuality("high");
          setLightingMode("NIGHT");
          setDayPhase("NIGHT");
          const rivalPos = nearWalkable(map, baseStreet.x + 2, baseStreet.y - 1, 0);
          setMasterPos(baseStreet);
          setVisibleCivilians([
            {
              publicEntityId: "exposed_rival",
              appearanceId: "civ_woman_1",
              pos: rivalPos,
              lastMoveDistance: 2,
              sprintedLastTurn: false,
              highlightedMasterName: "Tokiomi Tohsaka",
              hp: 82,
              hpMax: 100,
            },
            ...buildCrowdAround(map, baseStreet, 12, 12).civs,
          ]);
          break;
        }
        case "SUMMONING": {
          setGraphicsQuality("high");
          break;
        }
        case "COMMAND_SKILLS": {
          setGraphicsQuality("high");
          setLightingMode("NIGHT");
          setDayPhase("NIGHT");
          setShowBottomHud(true);
          setMasterPos(baseStreet);
          const sPos = nearWalkable(map, baseStreet.x + 1, baseStreet.y + 1, 0);
          setOwnServant({
            pos: sPos,
            servantClass: "SABER",
            trueName: "Artoria Pendragon",
            servantId: "artoria",
            hp: 180,
            hpMax: 180,
          });
          const enemyPos = nearWalkable(map, baseStreet.x + 5, baseStreet.y, 0);
          setVisibleServants([
            {
              publicServantId: "enemy_lancer",
              visualState: "REVEALED",
              pos: enemyPos,
              servantClass: "LANCER",
              servantId: "diarmuid",
              trueName: "Diarmuid Ua Duibhne",
              hp: 165,
              hpMax: 165,
            },
          ]);
          break;
        }
        case "COMBAT_ARENA": {
          setGraphicsQuality("high");
          setLightingMode("NIGHT");
          setDayPhase("NIGHT");
          setMasterPos(nearWalkable(map, baseStreet.x - 4, baseStreet.y - 3, 0));
          const pA = nearWalkable(map, baseStreet.x - 2, baseStreet.y, 0);
          const pB = nearWalkable(map, baseStreet.x + 3, baseStreet.y, 0);
          setOwnServant({
            pos: pA,
            servantClass: "SABER",
            trueName: "Artoria Pendragon",
            servantId: "artoria",
            hp: 170,
            hpMax: 180,
          });
          setVisibleServants([
            {
              publicServantId: "vs_gil",
              visualState: "REVEALED",
              pos: pB,
              servantClass: "ARCHER",
              servantId: "gilgamesh",
              trueName: "Gilgamesh",
              hp: 145,
              hpMax: 175,
            },
            {
              publicServantId: "vs_diarmuid",
              visualState: "REVEALED",
              pos: nearWalkable(map, baseStreet.x + 2, baseStreet.y - 3, 0),
              servantClass: "LANCER",
              servantId: "diarmuid",
              trueName: "Diarmuid",
              hp: 140,
              hpMax: 165,
            },
            {
              publicServantId: "vs_iskandar",
              visualState: "REVEALED",
              pos: nearWalkable(map, baseStreet.x - 1, baseStreet.y + 3, 0),
              servantClass: "RIDER",
              servantId: "iskandar",
              trueName: "Iskandar",
              hp: 190,
              hpMax: 210,
            },
          ]);
          break;
        }
        case "OUTPLAY_AMBUSH": {
          setGraphicsQuality("high");
          setLightingMode("NIGHT");
          setDayPhase("NIGHT");
          const start = nearWalkable(map, baseStreet.x, baseStreet.y, 0);
          const escapePath = walkPathNear(map, start, 8, -2);
          setMasterPos(escapePath[escapePath.length - 1] ?? start);
          setVisibleServants([
            {
              publicServantId: "ambush_rider",
              visualState: "REVEALED",
              pos: nearWalkable(map, start.x - 2, start.y, 0),
              servantClass: "CASTER",
              servantId: "gilles",
              trueName: "Gilles de Rais",
              hp: 150,
              hpMax: 150,
            },
          ]);
          applyReplay({
            turnNumber: 7,
            durationSec: 3.6,
            moveTracks: [{ rigKey: "self_master", path: escapePath, sprint: true }],
            actionCues: [],
          });
          break;
        }
        case "STRIKE_FROM_SHADOWS": {
          setGraphicsQuality("high");
          setLightingMode("NIGHT");
          setDayPhase("NIGHT");
          setFogEnabled(true);
          setShowLosOverlay(true);
          setMasterPos(baseStreet);
          setRevealedAttacker(false);
          break;
        }
        case "MAKE_ALLIANCES": {
          setGraphicsQuality("high");
          setLightingMode("NIGHT");
          setDayPhase("NIGHT");
          setShowChatRadii(true);
          setShowProximityChat(true);
          setMasterPos(baseStreet);
          const allyPos = nearWalkable(map, baseStreet.x + 2, baseStreet.y, 0);
          setOtherUnits([
            {
              pos: allyPos,
              label: "Unknown",
              bodyColor: 0x38bdf8,
              ringColor: 0x22c55e,
              appearanceId: "civ_woman_3",
            },
          ]);
          setChatMessages([
            {
              id: "m1",
              mode: "WHISPER",
              text: "Truce tonight? Archer is camping Sector 6.",
              senderLabel: "Unknown",
              isSelf: false,
              timestamp: Date.now() - 4000,
              clockText: "23:14",
              distanceTiles: 2,
            },
          ]);
          break;
        }
        case "GRAIL_WORLD_MAP": {
          setGraphicsQuality("high");
          setLightingMode("NIGHT");
          setDayPhase("NIGHT");
          setGrailSectorId(sector6?.id ?? 6);
          setShowWorldMapGrail(true);
          setMasterPos(baseStreet);
          break;
        }
        case "GRAIL_SHOWDOWN": {
          setGraphicsQuality("high");
          setLightingMode("NIGHT");
          setDayPhase("NIGHT");
          setGrailSectorId(sector6?.id ?? 6);
          setForceFullBuildings(false);
          const pLeft = nearWalkable(map, grailCenter.x - 2, grailCenter.y, 0);
          const pRight = nearWalkable(map, grailCenter.x + 2, grailCenter.y, 0);
          setMasterPos(nearWalkable(map, grailCenter.x - 5, grailCenter.y + 3, 0));
          setOwnServant({
            pos: pLeft,
            servantClass: "SABER",
            trueName: "Artoria Pendragon",
            servantId: "artoria",
            hp: 180,
            hpMax: 180,
          });
          setVisibleServants([
            {
              publicServantId: "final_gil",
              visualState: "REVEALED",
              pos: pRight,
              servantClass: "ARCHER",
              servantId: "gilgamesh",
              trueName: "Gilgamesh",
              hp: 175,
              hpMax: 175,
            },
          ]);
          break;
        }
      }
    },
    [map, baseStreet, grailCenter, hideStreetWalk, sector6, applyReplay],
  );

  // Update attacker visibility when revealedAttacker toggles in STRIKE_FROM_SHADOWS
  useEffect(() => {
    if (sceneId !== "STRIKE_FROM_SHADOWS") return;
    if (revealedAttacker) {
      const sniperPos = nearWalkable(map, baseStreet.x - 6, baseStreet.y - 3, 0);
      setFogEnabled(false);
      setVisibleCivilians([
        {
          publicEntityId: "shadow_sniper",
          appearanceId: "civ_salaryman_1",
          pos: sniperPos,
          lastMoveDistance: 0,
          sprintedLastTurn: false,
          highlightedMasterName: "Kiritsugu Emiya",
          hp: 90,
          hpMax: 100,
        },
      ]);
    } else {
      setVisibleCivilians([]);
    }
  }, [sceneId, revealedAttacker, map, baseStreet]);

  const fireVfx = useCallback(
    (
      kind: VfxEffectKind,
      origin: GridCoord,
      target: GridCoord,
      popup?: { kind: FloatingPopupKind; text: string; pos?: GridCoord },
    ) => {
      const id = `tvfx_${vfxIdRef.current++}`;
      const now = performance.now();
      setVfxList((prev) => [...prev, { id, kind, origin, target, createdAt: now }]);
      if (popup) {
        const pid = `tpop_${vfxIdRef.current++}`;
        setPopups((prev) => [
          ...prev,
          { id: pid, kind: popup.kind, text: popup.text, pos: popup.pos ?? target, createdAt: now },
        ]);
      }
    },
    [],
  );

  const animateCamera = useCallback(
    (
      from: CinematicCameraState,
      to: CinematicCameraState,
      durationMs: number,
    ): Promise<void> => {
      if (rafAnimRef.current) cancelAnimationFrame(rafAnimRef.current);
      return new Promise((resolve) => {
        const start = performance.now();
        const step = (now: number) => {
          const t = Math.min(1, (now - start) / Math.max(1, durationMs));
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          cameraSetterRef.current?.({
            targetX: from.targetX + (to.targetX - from.targetX) * ease,
            targetY: from.targetY + (to.targetY - from.targetY) * ease,
            targetZ: from.targetZ + (to.targetZ - from.targetZ) * ease,
            yaw: from.yaw + (to.yaw - from.yaw) * ease,
            pitch: from.pitch + (to.pitch - from.pitch) * ease,
            distance: from.distance + (to.distance - from.distance) * ease,
            firstPerson: to.firstPerson ?? from.firstPerson,
            fov: (from.fov !== undefined && to.fov !== undefined)
              ? from.fov + (to.fov - from.fov) * ease
              : (to.fov ?? from.fov),
          });
          if (t < 1) {
            rafAnimRef.current = requestAnimationFrame(step);
          } else {
            rafAnimRef.current = null;
            resolve();
          }
        };
        rafAnimRef.current = requestAnimationFrame(step);
      });
    },
    [],
  );

  // Register global Playwright director API
  useEffect(() => {
    window.__TRAILER_DIRECTOR__ = {
      ready: true,
      getSectors: () =>
        (map.sectors ?? []).map((s) => ({
          id: s.id,
          name: s.name,
          centerX: s.centerPoint.x + 0.5,
          centerZ: s.centerPoint.y + 0.5,
        })),
      getHideStreetWalk: () => hideStreetWalk,
      getProjectorPos: (coord) => projectorRef.current?.(coord) ?? null,
      getDomRect: (selector) => {
        const el = document.querySelector(selector);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height };
      },
      loadScene,
      setLighting: (mode) => {
        setLightingMode(mode);
        setDayPhase(mode === "DAY" ? "DAY" : "NIGHT");
      },
      setCamera: (cam) => {
        if (rafAnimRef.current) {
          cancelAnimationFrame(rafAnimRef.current);
          rafAnimRef.current = null;
        }
        cameraSetterRef.current?.(cam);
      },
      animateCamera,
      setSummonServant: (id) => setSummonServantId(id),
      fireVfx,
      setRevealReticle: (pos, visible, label = "HIDDEN MASTER") =>
        setRevealReticle({ pos, visible, label }),
      setDossierOpen,
      setHostileBanner: (visible, text = "HOSTILE REVEALED") =>
        setHostileBanner({ visible, text }),
      setCursor: (x, y, visible = true, clicking = false) =>
        setCursor({ x, y, visible, clicking }),
      setTargetingPreview,
      setSenseMagicPulse,
      pushChatMessage: (msg) =>
        setChatMessages((prev) => [
          ...prev,
          { ...msg, id: `cm_${Date.now()}_${prev.length}`, timestamp: Date.now() },
        ]),
      setMasterPos,
      setReplay: applyReplay,
      setFog: (fog, los = false) => {
        setFogEnabled(fog);
        setShowLosOverlay(los);
      },
      setRevealedAttacker,
      setSectorBadge,
    };
    return () => {
      delete window.__TRAILER_DIRECTOR__;
    };
  }, [map, hideStreetWalk, loadScene, animateCamera, fireVfx, applyReplay]);

  const activeUnit: MapUnitRenderInfo = useMemo(
    () => ({
      pos: masterPos,
      label: "You",
      bodyColor: 0x3b82f6,
      ringColor: 0xfacc15,
      appearanceId: "civ_salaryman_1",
      hp: 100,
      hpMax: 100,
    }),
    [masterPos],
  );

  const summonSnapshot = useMemo(
    () => makeFakeSummonSnapshot(summonServantId),
    [summonServantId],
  );

  const endgameEscalation: EndgameEscalationState = useMemo(
    () => ({
      day10Active: true,
      day12Active: true,
      day14NightActive: false,
      grailSectorId: sector6?.id ?? 6,
      grailSectorName: sector6?.name ?? "Church Hill",
      districtCounts: (map.sectors ?? []).map((s) => ({
        sectorId: s.id,
        sectorName: s.name,
        aliveMasterCount: s.id === (sector6?.id ?? 6) ? 2 : 0,
        knownMasters: [],
      })),
    }),
    [map.sectors, sector6],
  );

  const reticleScreen = revealReticle.visible
    ? projectorRef.current?.(revealReticle.pos) ?? null
    : null;

  const dossierScreen = dossierOpen
    ? projectorRef.current?.(
        nearWalkable(map, baseStreet.x + 2, baseStreet.y, 0),
      ) ?? { x: 960, y: 420 }
    : null;

  const noop = useCallback(() => {}, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#050810] select-none">
      {/* Real 3D Tactical City Renderer (hidden only during SUMMONING fullscreen sequence) */}
      {sceneId !== "SUMMONING" ? (
        <CityMap3DCanvas
          map={map}
          activeUnit={activeUnit}
          otherUnits={otherUnits}
          ownServant={ownServant}
          visibleCivilians={visibleCivilians}
          visibleServants={visibleServants}
          onMoveActiveUnit={noop}
          showGridCoords={false}
          xRayBuildings={false}
          dimOtherLayers={false}
          fogEnabled={fogEnabled}
          showLosOverlay={showLosOverlay}
          showChatRadii={showChatRadii}
          centerSignal={0}
          dayPhase={dayPhase}
          lightingPreviewMode={lightingMode}
          targetingPreview={targetingPreview}
          senseMagicPulse={senseMagicPulse}
          grailSectorId={grailSectorId}
          turnReplay={turnReplay}
          debugReplaySignal={replaySignal}
          graphicsQuality={graphicsQuality}
          onRegisterProjector={handleRegisterProjector}
          onRegisterCinematicCamera={handleRegisterCinematicCamera}
          hideBottomControls
          forceFullBuildings={forceFullBuildings}
          clearCameraLineOfSight={!forceFullBuildings}
        />
      ) : null}

      {/* Real PixiJS VFX Overlay for Noble Phantasms, Skills & Crit Popups */}
      {sceneId !== "SUMMONING" ? (
        <PixiVfxOverlay
          projectWorldToScreen={projectorRef.current}
          activeEffects={vfxList}
          activePopups={popups}
          onEffectComplete={(id) =>
            setVfxList((prev) => prev.filter((item) => item.id !== id))
          }
          onPopupComplete={(id) =>
            setPopups((prev) => prev.filter((item) => item.id !== id))
          }
        />
      ) : null}

      {/* Real Servant Summoning Animation */}
      {sceneId === "SUMMONING" ? (
        <MatchIntroSequence snapshot={summonSnapshot} playerId="trailer-p1" />
      ) : null}

      {/* Subtle Sector Name Pill during 9-sector aerial sweep */}
      {sectorBadge ? (
        <div className="pointer-events-none fixed top-7 left-8 z-40 flex items-center gap-3 rounded-lg border border-[#d4af6a]/60 bg-[#070b14]/82 px-5 py-2 shadow-2xl backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-[#f6d77d] shadow-[0_0_10px_#f6d77d]" />
          <span className="font-fate-serif text-lg font-bold uppercase tracking-[0.2em] text-[#fce8ae]">
            {sectorBadge}
          </span>
        </div>
      ) : null}

      {/* Video-only Hidden Master Reveal VFX (Fate Command Seal / Magic Circle Scan) */}
      {revealReticle.visible && reticleScreen ? (
        <div
          className="pointer-events-none fixed z-40 -translate-x-1/2 -translate-y-1/2"
          style={{ left: reticleScreen.x, top: reticleScreen.y - 26 }}
        >
          <div className="relative flex h-44 w-44 items-center justify-center">
            <div className="absolute inset-0 animate-ping rounded-full border-2 border-rose-500/80 opacity-60" />
            <div className="igw-circle-spin absolute inset-1 text-[#facc15] drop-shadow-[0_0_18px_rgba(250,204,21,0.85)]">
              <HexMagicCircleSvg className="h-full w-full" />
            </div>
            <div className="absolute inset-8 rounded-full border-2 border-rose-400/90 bg-rose-500/15 shadow-[0_0_32px_rgba(244,63,94,0.65)]" />
            <span className="absolute -top-8 whitespace-nowrap rounded border border-[#facc15]/80 bg-[#140a10]/92 px-3 py-1 font-fate-serif text-xs font-bold tracking-[0.22em] text-[#fde047] shadow-xl">
              {revealReticle.label}
            </span>
          </div>
        </div>
      ) : null}

      {/* Clean Investigate Life Dossier Popup */}
      {dossierOpen && dossierScreen ? (
        <div
          className="pointer-events-none fixed z-40 w-72 rounded-xl border border-[#d4af6a]/75 bg-[#0b101b]/95 p-4 text-left shadow-[0_18px_48px_rgba(0,0,0,0.85)] backdrop-blur-md"
          style={{
            left: Math.min(1560, Math.max(80, dossierScreen.x + 36)),
            top: Math.min(720, Math.max(80, dossierScreen.y - 90)),
          }}
        >
          <div className="flex items-center justify-between border-b border-[#d4af6a]/30 pb-2">
            <span className="font-fate-serif text-xs font-bold uppercase tracking-[0.18em] text-[#f6d77d]">
              Investigate Life
            </span>
            <span className="rounded border border-emerald-400/50 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
              DOSSIER
            </span>
          </div>
          <div className="mt-2.5 space-y-1 text-xs text-[#e5dcc8]">
            <div className="text-base font-bold text-white">Haruto Takahashi</div>
            <div><span className="text-[#94a3b8]">Occupation:</span> Antique Bookshop Clerk</div>
            <div><span className="text-[#94a3b8]">Hobbies:</span> Chess, Late-night walks</div>
            <div><span className="text-[#94a3b8]">Note:</span> Often seen near the Church steps.</div>
          </div>
        </div>
      ) : null}

      {/* Hostile Revealed Alert Banner (Strike from the Shadows) */}
      {hostileBanner.visible ? (
        <div className="pointer-events-none fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-rose-400/85 bg-[#1b090e]/92 px-7 py-2.5 shadow-[0_0_32px_rgba(225,29,72,0.55)] backdrop-blur">
          <span className="font-fate-serif text-base font-bold uppercase tracking-[0.26em] text-rose-200">
            {hostileBanner.text}
          </span>
        </div>
      ) : null}

      {/* Real Investigation Actions HUD */}
      {showInvestigateHud ? (
        <div className="pointer-events-none fixed bottom-28 left-1/2 z-30 -translate-x-1/2">
          <InvestigationActionsHud
            visible
            isQueued={sceneId === "INVESTIGATE_LIFE"}
            isSenseMagicQueued={sceneId === "SENSE_MAGIC"}
            masterInt={72}
            masterMc={68}
            notebookSpeed={1.0}
            investigationStreak={0}
            turnsSinceInvestigation={3}
            onToggleInvestigatePeople={noop}
            onToggleSenseMagic={noop}
          />
        </div>
      ) : null}

      {/* Real Bottom Action HUD for Master & Servant Skill Hover / Telegraph */}
      {showBottomHud ? (
        <BottomActionHud
          selectedMasterId="kiritsugu"
          selectedServantId="artoria"
          servantMaterialized
          hp={100}
          hpMax={100}
          mana={100}
          manaMax={100}
          servantHp={180}
          servantHpMax={180}
          servantMana={100}
          servantManaMax={100}
          combatInteractable
          targetingActor={targetingPreview?.actor === "SERVANT" ? "SERVANT" : targetingPreview?.actor === "MASTER" ? "MASTER" : null}
          targetingSlot={targetingPreview?.slot ?? null}
          onSelectSkill={noop}
        />
      ) : null}

      {/* Real Proximity Chat HUD for Make Alliances */}
      {showProximityChat ? (
        <div className="[&_[data-hud-zone=proximity-chat]]:!bottom-56 [&_[data-hud-zone=proximity-chat]]:!left-12 [&_[data-hud-zone=proximity-chat]]:origin-bottom-left [&_[data-hud-zone=proximity-chat]]:scale-110">
          <ProximityChatHud messages={chatMessages} onSendChat={noop} />
        </div>
      ) : null}

      {/* Real World Map Drawer for Grail Site Spawn */}
      {showWorldMapGrail ? (
        <SectorMapDrawer
          isOpen
          onClose={noop}
          map={map}
          myPos={masterPos}
          myServantPos={null}
          visibleCivilians={[]}
          visibleServants={[]}
          dayPhase="NIGHT"
          endgameEscalation={endgameEscalation}
          initialScope="WORLD"
        />
      ) : null}

      {/* Virtual Glowing Mouse Cursor for UI/Skill/NPC Interaction Shots */}
      {cursor.visible ? (
        <div
          className="pointer-events-none fixed z-[90] transition-transform duration-100"
          style={{
            left: cursor.x,
            top: cursor.y,
            transform: cursor.clicking ? "scale(0.84)" : "scale(1)",
          }}
        >
          {cursor.clicking ? (
            <div className="absolute -left-5 -top-5 h-10 w-10 animate-ping rounded-full border-2 border-[#f6d77d]" />
          ) : null}
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            className="drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]"
          >
            <path
              d="M4 3l14 9-6.2 1.2L15 20l-2.6 1.2-3.2-6.8L4 18V3z"
              fill="#f8fafc"
              stroke="#0b0e14"
              strokeWidth="1.5"
            />
          </svg>
        </div>
      ) : null}
    </div>
  );
}
export default TrailerStudioStage;
