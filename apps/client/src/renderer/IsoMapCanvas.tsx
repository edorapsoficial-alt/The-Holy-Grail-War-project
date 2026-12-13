import { useEffect, useRef, useState } from "react";
import { Application, Container, Graphics, Text, TextStyle } from "pixi.js";
import {
  CHAT_SPEECH_RADIUS,
  CHAT_WHISPER_RADIUS,
  INSPECT_BOUNDED_SCAN_RADIUS,
  SHOP_DEFINITIONS,
  canObserverSeeLayer,
  computeSmokeBlockedTileKeys,
  computeVisibleTiles,
  findShortestPath,
  getBuildingAt,
  getCivilianAppearance,
  getLineTilesInDirection,
  getShopNpcTrafficTier,
  getStairDestination,
  getTileAt,
  hasLineOfSight,
  isPosWithinBoundedAura,
  isPublicNamedBuilding,
  isTileWalkable,
  isValidArtoriaLeapTarget,
  tileKey,
  type ActionSlot,
  type BuildingDefinition,
  type CivilianAppearance,
  type DayPhase,
  type DaytimeAlertMarker,
  type DebugGmEntity,
  type GridCoord,
  type GroundLootDrop,
  type HeightLayer,
  type InsectPlagueZone,
  type MapProp,
  type MercurySensorRecord,
  type OpenDoorState,
  type QueuedCombatAction,
  type ScorchedGroundZone,
  type SectorMapData,
  type ServantClass,
  type ServantVisualState,
  type ShopType,
  type SkillExecutionSpec,
  type SmokeCloudRecord,
  type SpySwarmRecord,
  type TileKind,
  type VisibleBoundedField,
  type VisibleCivilianEntity,
  type VisibleFootprintMark,
  type VisibleServantEntity,
} from "@hgw/shared";
import { LAYER_Z_PX, TILE_H, TILE_W, isoToScreen, screenToIso } from "./isoProjection.js";

export interface TargetingPreviewOverlay {
  actor: "MASTER" | "SERVANT";
  slot: ActionSlot;
  actorPos: GridCoord;
  range: number;
  aoeRadius: number;
  lineWidth: number;
  targetType: string;
  label: string;
  targetLayer?: HeightLayer;
  isSelfClick?: boolean;
}

export interface QueuedCombatMarker {
  actorPos: GridCoord;
  range: number;
  spec: SkillExecutionSpec;
  action: QueuedCombatAction;
}

export interface MapUnitRenderInfo {
  pos: GridCoord;
  label: string;
  bodyColor: number;
  ringColor: number;
  appearanceId?: string;
  hideLabel?: boolean;
  sprintedLastTurn?: boolean;
  highlightedMasterName?: string;
  sensorDetected?: boolean;
  plagueRevealed?: boolean;
  hp?: number;
  hpMax?: number;
  shield?: number;
  gmTag?: {
    kind: "PLAYER" | "NPC";
    text: string;
  };
}

export interface IsoMapCanvasProps {
  map: SectorMapData;
  activeUnit: MapUnitRenderInfo;
  otherUnits: MapUnitRenderInfo[];
  ownServant?: {
    pos: GridCoord;
    servantClass: ServantClass;
    trueName: string;
    hp?: number;
    hpMax?: number;
    shield?: number;
  } | null;
  visibleCivilians?: VisibleCivilianEntity[];
  visibleServants?: VisibleServantEntity[];
  debugGmEntities?: DebugGmEntity[];
  onMoveActiveUnit: (nextPos: GridCoord) => void;
  showGridCoords: boolean;
  xRayBuildings: boolean;
  dimOtherLayers: boolean;
  fogEnabled: boolean;
  showLosOverlay: boolean;
  showChatRadii?: boolean;
  centerSignal: number;
  wegoActive?: boolean;
  reachableTiles?: Map<string, number>;
  normalMoveLimit?: number;
  plannedPath?: GridCoord[];
  servantPlannedPath?: GridCoord[];
  plannedStairTarget?: GridCoord | null;
  servantPlannedStairTarget?: GridCoord | null;
  onPlanTileClick?: (tile: GridCoord, hitEntityId?: string | null) => void;
  onStepKeyInWego?: (dx: number, dy: number) => void;
  activeControlActor?: "MASTER" | "SERVANT" | "SWARM";
  onSelectControlActor?: (actor: "MASTER" | "SERVANT" | "SWARM") => void;
  targetingPreview?: TargetingPreviewOverlay | null;
  queuedMasterTarget?: QueuedCombatMarker | null;
  queuedServantTarget?: QueuedCombatMarker | null;
  zocTiles?: GridCoord[];
  visibleTraps?: Array<{ id: string; pos: GridCoord; isOwn: boolean }>;
  showTetherRadius?: boolean;
  tetherRange?: number;
  dayPhase?: DayPhase;
  daytimeAlerts?: DaytimeAlertMarker[];
  showDistrictOverlay?: boolean;
  showTransitRoutes?: boolean;
  openDoors?: OpenDoorState[];
  visibleBoundedFields?: VisibleBoundedField[];
  sealedDoorTiles?: GridCoord[];
  showBoundedScanRadius?: boolean;
  smokeClouds?: SmokeCloudRecord[];
  scorchedZones?: ScorchedGroundZone[];
  ownMercurySensors?: MercurySensorRecord[];
  ownSpySwarm?: SpySwarmRecord | null;
  insectPlagueZones?: InsectPlagueZone[];
  domainVisionOrigin?: GridCoord | null;
  extraVisionRadius?: number;
  visibleGroundDrops?: GroundLootDrop[];
  visibleFootprints?: VisibleFootprintMark[];
  showShopTrafficOverlay?: boolean;
  onCombatTargetClick?: (tile: GridCoord, hitEntityId?: string | null) => void;
}

const TILE_COLORS: Record<TileKind, { fill: number; stroke: number }> = {
  EMPTY: { fill: 0x000000, stroke: 0x000000 },
  STREET: { fill: 0x1e2532, stroke: 0x2a3345 },
  SIDEWALK: { fill: 0x2c3444, stroke: 0x3a4457 },
  PARK: { fill: 0x1f4732, stroke: 0x2d6447 },
  WATER: { fill: 0x133554, stroke: 0x1d4d78 },
  BRIDGE: { fill: 0x3b4252, stroke: 0x64748b },
  FLOOR_INTERIOR: { fill: 0x3b352d, stroke: 0x52493d },
  BALCONY: { fill: 0x455063, stroke: 0x62718a },
  ROOF: { fill: 0x4b3f40, stroke: 0x6b5a5b },
  SUBWAY_PLATFORM: { fill: 0x334155, stroke: 0x64748b },
  RAIL_TRACK: { fill: 0x111827, stroke: 0x475569 },
  STAIRS_UP: { fill: 0xb45309, stroke: 0xfef08a },
  STAIRS_DOWN: { fill: 0x0e7490, stroke: 0x67e8f9 },
  DOOR: { fill: 0x735230, stroke: 0xc8aa6e },
  WALL: { fill: 0x242a36, stroke: 0x455066 },
};

function drawDiamondPoints(sx: number, sy: number): number[] {
  return [
    sx,
    sy,
    sx + TILE_W / 2,
    sy + TILE_H / 2,
    sx,
    sy + TILE_H,
    sx - TILE_W / 2,
    sy + TILE_H / 2,
  ];
}

function drawWallPrism(
  g: Graphics,
  sx: number,
  sy: number,
  wallHeightPx: number,
  topColor: number,
  leftColor: number,
  rightColor: number,
  strokeColor: number,
) {
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;

  g.poly([
    sx - hw,
    sy + hh,
    sx,
    sy + TILE_H,
    sx,
    sy + TILE_H - wallHeightPx,
    sx - hw,
    sy + hh - wallHeightPx,
  ])
    .fill({ color: leftColor })
    .stroke({ color: strokeColor, width: 1, alpha: 0.5 });

  g.poly([
    sx,
    sy + TILE_H,
    sx + hw,
    sy + hh,
    sx + hw,
    sy + hh - wallHeightPx,
    sx,
    sy + TILE_H - wallHeightPx,
  ])
    .fill({ color: rightColor })
    .stroke({ color: strokeColor, width: 1, alpha: 0.5 });

  g.poly([
    sx,
    sy - wallHeightPx,
    sx + hw,
    sy + hh - wallHeightPx,
    sx,
    sy + TILE_H - wallHeightPx,
    sx - hw,
    sy + hh - wallHeightPx,
  ])
    .fill({ color: topColor })
    .stroke({ color: strokeColor, width: 1, alpha: 0.7 });
}

function drawStandeeHpBar(
  g: Graphics,
  sx: number,
  topY: number,
  hp?: number,
  hpMax?: number,
  shield?: number,
) {
  if (!hpMax || hpMax <= 0) return;
  const effHp = Math.max(0, Math.min(hpMax, hp ?? hpMax));
  if (effHp >= hpMax && (!shield || shield <= 0)) return;
  const width = 26;
  const left = sx - width / 2;
  g.rect(left, topY, width, 4).fill({ color: 0x0b0e14, alpha: 0.9 });
  g.rect(left + 0.5, topY + 0.5, ((width - 1) * effHp) / hpMax, 3).fill({
    color: effHp / hpMax > 0.35 ? 0x22c55e : 0xef4444,
  });
  if (shield && shield > 0) {
    const shieldW = Math.min(width - 1, ((width - 1) * shield) / hpMax);
    g.rect(left + 0.5, topY - 2.5, shieldW, 2).fill({ color: 0x38bdf8 });
  }
}

function createStandeeGraphic(
  unit: MapUnitRenderInfo,
  ghostMode = false,
): Container {
  const container = new Container();
  container.zIndex = unit.pos.z * 1000 + unit.pos.x + unit.pos.y;
  const { sx, sy } = isoToScreen(unit.pos.x, unit.pos.y, unit.pos.z);
  const standee = new Graphics();

  const appearance: CivilianAppearance | null = unit.appearanceId
    ? getCivilianAppearance(unit.appearanceId)
    : null;

  const coatColor = appearance ? appearance.coatColor : unit.bodyColor;
  const trimColor = unit.gmTag
    ? unit.gmTag.kind === "PLAYER"
      ? 0xef4444
      : 0x94a3b8
    : unit.ringColor;
  const hairColor = appearance ? appearance.hairColor : coatColor;
  const skinColor = appearance ? appearance.skinColor : 0xf6eedc;
  const alpha = ghostMode ? 0.42 : 1;

  // Ground shadow
  standee
    .ellipse(sx, sy + TILE_H / 2 + 2, 13, 7)
    .fill({ color: 0x000000, alpha: ghostMode ? 0.22 : 0.55 });

  // Sprint suspicion tell: amber speed lines behind torso
  if (unit.sprintedLastTurn && !ghostMode) {
    standee
      .moveTo(sx - 16, sy + TILE_H / 2 - 20)
      .lineTo(sx - 9, sy + TILE_H / 2 - 20)
      .moveTo(sx - 18, sy + TILE_H / 2 - 13)
      .lineTo(sx - 10, sy + TILE_H / 2 - 13)
      .moveTo(sx - 15, sy + TILE_H / 2 - 6)
      .lineTo(sx - 9, sy + TILE_H / 2 - 6)
      .stroke({ color: 0xf59e0b, width: 2, alpha: 0.9 });
  }

  // GM Highlight ring or 100% Master Notebook highlight ring
  if (unit.gmTag) {
    standee
      .ellipse(sx, sy + TILE_H / 2 + 2, 17, 9)
      .stroke({
        color: unit.gmTag.kind === "PLAYER" ? 0xef4444 : 0x64748b,
        width: unit.gmTag.kind === "PLAYER" ? 2.5 : 1.5,
        alpha: 0.9,
      });
  } else if (unit.highlightedMasterName && !ghostMode) {
    standee
      .ellipse(sx, sy + TILE_H / 2 + 2, 17, 9)
      .stroke({ color: 0xf59e0b, width: 2.5, alpha: 0.95 });
  } else if (unit.plagueRevealed && !ghostMode) {
    standee
      .ellipse(sx, sy + TILE_H / 2 + 2, 18, 10)
      .stroke({ color: 0x4ade80, width: 2.5, alpha: 0.95 });
  } else if (unit.sensorDetected && !ghostMode) {
    standee
      .ellipse(sx, sy + TILE_H / 2 + 2, 18, 10)
      .stroke({ color: 0x22d3ee, width: 2.5, alpha: 0.95 });
  }

  // Torso / Coat
  standee
    .roundRect(sx - 8, sy + TILE_H / 2 - 28, 16, 28, 4)
    .fill({ color: coatColor, alpha })
    .stroke({ color: trimColor, width: unit.gmTag?.kind === "PLAYER" ? 2 : 1.4, alpha });

  // Head + Hair
  standee
    .circle(sx, sy + TILE_H / 2 - 34, 6.5)
    .fill({ color: skinColor, alpha })
    .stroke({ color: coatColor, width: 1.2, alpha });

  standee
    .roundRect(sx - 6.5, sy + TILE_H / 2 - 41.5, 13, 5.5, 3)
    .fill({ color: hairColor, alpha });

  if (appearance?.hatStyle === "cap") {
    standee
      .roundRect(sx - 7, sy + TILE_H / 2 - 42, 14, 4, 2)
      .fill({ color: appearance.trimColor, alpha });
  } else if (appearance?.hatStyle === "beret") {
    standee
      .ellipse(sx + 1, sy + TILE_H / 2 - 40, 8, 3.2)
      .fill({ color: appearance.trimColor, alpha });
  }

  container.addChild(standee);
  drawStandeeHpBar(standee, sx, sy + TILE_H / 2 - 47, unit.hp, unit.hpMax, unit.shield);

  if (unit.sprintedLastTurn && !ghostMode) {
    const sprintTag = new Text({
      text: "⚡ Running",
      style: new TextStyle({
        fontSize: 10,
        fontWeight: "bold",
        fill: "#fbbf24",
        fontFamily: "sans-serif",
        dropShadow: { color: "#000000", alpha: 0.95, distance: 1, blur: 2 },
      }),
    });
    sprintTag.anchor.set(0.5);
    sprintTag.x = sx;
    sprintTag.y = sy + TILE_H / 2 - 50;
    container.addChild(sprintTag);
  }

  if (unit.gmTag) {
    const gmBadge = new Text({
      text: unit.gmTag.text,
      style: new TextStyle({
        fontSize: 10,
        fontWeight: "bold",
        fill: unit.gmTag.kind === "PLAYER" ? "#f87171" : "#94a3b8",
        fontFamily: "monospace",
        dropShadow: { color: "#000000", alpha: 0.95, distance: 1, blur: 3 },
      }),
    });
    gmBadge.anchor.set(0.5);
    gmBadge.x = sx;
    gmBadge.y = sy + TILE_H / 2 - (unit.sprintedLastTurn ? 63 : 50);
    container.addChild(gmBadge);
  } else if (unit.highlightedMasterName) {
    const highlightTag = new Text({
      text: `${unit.highlightedMasterName} [Master]`,
      style: new TextStyle({
        fontSize: 10,
        fontWeight: "bold",
        fill: "#fbbf24",
        fontFamily: "sans-serif",
        dropShadow: { color: "#000000", alpha: 0.95, distance: 1, blur: 3 },
      }),
    });
    highlightTag.anchor.set(0.5);
    highlightTag.x = sx;
    highlightTag.y = sy + TILE_H / 2 - (unit.sprintedLastTurn ? 63 : 50);
    container.addChild(highlightTag);
  } else if (unit.plagueRevealed) {
    const plagueTag = new Text({
      text: "REVEALED (PLAGUE)",
      style: new TextStyle({
        fontSize: 10,
        fontWeight: "bold",
        fill: "#4ade80",
        fontFamily: "monospace",
        dropShadow: { color: "#000000", alpha: 0.95, distance: 1, blur: 3 },
      }),
    });
    plagueTag.anchor.set(0.5);
    plagueTag.x = sx;
    plagueTag.y = sy + TILE_H / 2 - (unit.sprintedLastTurn ? 63 : 50);
    container.addChild(plagueTag);
  } else if (unit.sensorDetected) {
    const sensorTag = new Text({
      text: "MAGE DETECTED",
      style: new TextStyle({
        fontSize: 10,
        fontWeight: "bold",
        fill: "#22d3ee",
        fontFamily: "monospace",
        dropShadow: { color: "#000000", alpha: 0.95, distance: 1, blur: 3 },
      }),
    });
    sensorTag.anchor.set(0.5);
    sensorTag.x = sx;
    sensorTag.y = sy + TILE_H / 2 - (unit.sprintedLastTurn ? 63 : 50);
    container.addChild(sensorTag);
  } else if (!unit.hideLabel) {
    const nameTag = new Text({
      text: `${unit.label} [L${unit.pos.z}]${ghostMode ? " (HIDDEN)" : ""}`,
      style: new TextStyle({
        fontSize: 11,
        fontWeight: "bold",
        fill: ghostMode ? "#fca5a5" : "#fef08a",
        fontFamily: "sans-serif",
        dropShadow: { color: "#000000", alpha: 0.9, distance: 1, blur: 2 },
      }),
    });
    nameTag.anchor.set(0.5);
    nameTag.x = sx;
    nameTag.y = sy + TILE_H / 2 - 50;
    container.addChild(nameTag);
  }

  return container;
}

const CLASS_VISUALS: Record<
  ServantClass,
  { color: number; emblem: string }
> = {
  SABER: { color: 0x2563eb, emblem: "S" },
  LANCER: { color: 0x0284c7, emblem: "L" },
  ARCHER: { color: 0xb91c1c, emblem: "A" },
  RIDER: { color: 0x7c3aed, emblem: "R" },
  CASTER: { color: 0x4338ca, emblem: "C" },
  ASSASSIN: { color: 0x334155, emblem: "As" },
  BERSERKER: { color: 0x991b1b, emblem: "B" },
  EXTRA: { color: 0xdb2777, emblem: "Ex" },
};

function createServantStandeeGraphic(opts: {
  pos: GridCoord;
  visualState: ServantVisualState;
  servantClass?: ServantClass;
  trueName?: string;
  isOwn?: boolean;
  sensorDetected?: boolean;
  plagueRevealed?: boolean;
  hp?: number;
  hpMax?: number;
  shield?: number;
}): Container {
  const {
    pos,
    visualState,
    servantClass,
    trueName,
    isOwn = false,
    sensorDetected = false,
    plagueRevealed = false,
    hp,
    hpMax,
    shield,
  } = opts;
  const container = new Container();
  container.zIndex = pos.z * 1000 + pos.x + pos.y;
  const { sx, sy } = isoToScreen(pos.x, pos.y, pos.z);
  const g = new Graphics();

  const classStyle = servantClass ? CLASS_VISUALS[servantClass] : null;
  const isHidden = visualState === "HIDDEN";
  const isClassOnly = visualState === "CLASS";

  const bodyFill = isHidden ? 0x0f172a : (classStyle?.color ?? 0x38bdf8);
  const rimColor = isOwn
    ? 0x38bdf8
    : plagueRevealed
      ? 0x4ade80
      : sensorDetected
        ? 0x22d3ee
        : isHidden
          ? 0x64748b
          : isClassOnly
            ? 0x93c5fd
            : 0xfacc15;

  // Base aura + shadow
  g.ellipse(sx, sy + TILE_H / 2 + 2, 16, 8)
    .fill({ color: 0x000000, alpha: 0.6 })
    .stroke({ color: rimColor, width: isHidden ? 1.2 : 2, alpha: 0.9 });

  // Servant cloak/armor body (taller than civilians)
  g.roundRect(sx - 9, sy + TILE_H / 2 - 33, 18, 33, 4)
    .fill({ color: bodyFill, alpha: isHidden ? 0.85 : 1 })
    .stroke({ color: rimColor, width: 1.8 });

  // Head / Hood
  g.circle(sx, sy + TILE_H / 2 - 40, 7)
    .fill({ color: isHidden ? 0x090d16 : 0xf5d6bc })
    .stroke({ color: rimColor, width: 1.4 });

  if (isHidden) {
    // Glowing silhouette eyes — identical across all HIDDEN Servants
    g.circle(sx - 2.2, sy + TILE_H / 2 - 40, 1.3).fill({ color: 0xf87171 });
    g.circle(sx + 2.2, sy + TILE_H / 2 - 40, 1.3).fill({ color: 0xf87171 });
  } else if (classStyle) {
    const emblemText = new Text({
      text: classStyle.emblem,
      style: new TextStyle({
        fontSize: 10,
        fontWeight: "bold",
        fill: "#ffffff",
        fontFamily: "monospace",
      }),
    });
    emblemText.anchor.set(0.5);
    emblemText.x = sx;
    emblemText.y = sy + TILE_H / 2 - 17;
    container.addChild(g, emblemText);
  }

  if (isHidden || !classStyle) {
    container.addChild(g);
  }
  drawStandeeHpBar(g, sx, sy + TILE_H / 2 - 51, hp, hpMax, shield);

  const badgeTag = `${plagueRevealed ? " [REVEALED]" : ""}${sensorDetected ? " [SENSOR]" : ""}`;
  const tagLabel = isOwn
    ? `${trueName ?? servantClass} (Yours)`
    : `${
        isHidden
          ? "??? [Servant]"
          : isClassOnly
            ? `[${servantClass}]`
            : `${trueName} (${servantClass})`
      }${badgeTag}`;

  const tagFill = isOwn
    ? "#67e8f9"
    : plagueRevealed
      ? "#4ade80"
      : sensorDetected
        ? "#22d3ee"
        : isHidden
          ? "#94a3b8"
          : isClassOnly
            ? "#93c5fd"
            : "#facc15";

  const label = new Text({
    text: tagLabel,
    style: new TextStyle({
      fontSize: 10,
      fontWeight: "bold",
      fill: tagFill,
      fontFamily: "sans-serif",
      dropShadow: { color: "#000000", alpha: 0.95, distance: 1, blur: 3 },
    }),
  });
  label.anchor.set(0.5);
  label.x = sx;
  label.y = sy + TILE_H / 2 - 56;
  container.addChild(label);

  return container;
}

function drawPropIsometric(g: Graphics, prop: MapProp, sx: number, sy: number) {
  const cy = sy + TILE_H / 2;
  switch (prop.kind) {
    case "LAMP_POST":
      g.rect(sx - 1.5, cy - 26, 3, 25).fill({ color: 0x334155 });
      g.rect(sx - 4, cy - 28, 8, 4).fill({ color: 0xfef08a, alpha: 0.95 }).stroke({ color: 0x94a3b8, width: 1 });
      break;
    case "TRASH_CAN":
      g.roundRect(sx - 5, cy - 11, 10, 11, 2).fill({ color: 0x475569 }).stroke({ color: 0x94a3b8, width: 1 });
      g.rect(sx - 6, cy - 13, 12, 3).fill({ color: 0x64748b });
      break;
    case "BENCH":
      g.rect(sx - 11, cy - 6, 22, 4).fill({ color: 0x92400e }).stroke({ color: 0x451a03, width: 0.9 });
      g.rect(sx - 11, cy - 10, 22, 3).fill({ color: 0x78350f });
      g.rect(sx - 9, cy - 2, 2, 4).fill({ color: 0x1e293b });
      g.rect(sx + 7, cy - 2, 2, 4).fill({ color: 0x1e293b });
      break;
    case "TREE":
      g.rect(sx - 2.5, cy - 12, 5, 13).fill({ color: 0x5c3a21 });
      g.circle(sx, cy - 19, 11).fill({ color: 0x166534 }).stroke({ color: 0x14532d, width: 1 });
      g.circle(sx - 4, cy - 22, 7).fill({ color: 0x15803d });
      g.circle(sx + 4, cy - 16, 6).fill({ color: 0x22c55e, alpha: 0.45 });
      break;
    case "HYDRANT":
      g.roundRect(sx - 3.5, cy - 10, 7, 10, 2).fill({ color: 0xdc2626 }).stroke({ color: 0x7f1d1d, width: 0.9 });
      g.rect(sx - 5, cy - 8, 10, 2.5).fill({ color: 0xef4444 });
      break;
    case "VENDING_MACHINE":
      g.roundRect(sx - 7, cy - 20, 14, 20, 1.5).fill({ color: 0x1e3a8a }).stroke({ color: 0x60a5fa, width: 1 });
      g.rect(sx - 5, cy - 17, 10, 9).fill({ color: 0xbae6fd, alpha: 0.85 });
      g.rect(sx - 4, cy - 5, 8, 3).fill({ color: 0x0f172a });
      break;
    case "NEWS_STAND":
      g.rect(sx - 9, cy - 16, 18, 16).fill({ color: 0x1e293b }).stroke({ color: 0x94a3b8, width: 1 });
      g.poly([sx - 11, cy - 16, sx, cy - 23, sx + 11, cy - 16]).fill({ color: 0xb45309 }).stroke({ color: 0xf59e0b, width: 1 });
      g.rect(sx - 6, cy - 11, 12, 5).fill({ color: 0xf8fafc, alpha: 0.9 });
      break;
    case "BOLLARD":
      g.roundRect(sx - 2.5, cy - 8, 5, 8, 1.5).fill({ color: 0x334155 });
      g.rect(sx - 2.5, cy - 8, 5, 2.5).fill({ color: 0xfacc15 });
      break;
    case "SHIPPING_CRATE":
      g.rect(sx - 12, cy - 16, 24, 16).fill({ color: 0x9a3412 }).stroke({ color: 0x431407, width: 1.1 });
      g.moveTo(sx - 12, cy - 8).lineTo(sx + 12, cy - 8).stroke({ color: 0x7c2d12, width: 1 });
      g.moveTo(sx, cy - 16).lineTo(sx, cy).stroke({ color: 0x7c2d12, width: 1 });
      break;
    case "GRAVESTONE":
      g.roundRect(sx - 5, cy - 14, 10, 14, 4).fill({ color: 0x64748b }).stroke({ color: 0x334155, width: 1 });
      g.moveTo(sx, cy - 11).lineTo(sx, cy - 4).stroke({ color: 0x1e293b, width: 1.2 });
      g.moveTo(sx - 3, cy - 8).lineTo(sx + 3, cy - 8).stroke({ color: 0x1e293b, width: 1.2 });
      break;
    case "TORII_GATE":
      g.rect(sx - 13, cy - 28, 3.5, 28).fill({ color: 0xdc2626 });
      g.rect(sx + 9.5, cy - 28, 3.5, 28).fill({ color: 0xdc2626 });
      g.rect(sx - 17, cy - 30, 34, 4).fill({ color: 0x991b1b });
      g.rect(sx - 14, cy - 23, 28, 3).fill({ color: 0xdc2626 });
      break;
    case "LIGHTHOUSE_BEACON":
      g.poly([sx - 7, cy, sx - 4, cy - 32, sx + 4, cy - 32, sx + 7, cy]).fill({ color: 0xe2e8f0 }).stroke({ color: 0x64748b, width: 1 });
      g.rect(sx - 5, cy - 18, 10, 5).fill({ color: 0xef4444 });
      g.circle(sx, cy - 35, 5).fill({ color: 0x67e8f9 });
      break;
    case "AC_UNIT":
      g.rect(sx - 7, cy - 8, 14, 8).fill({ color: 0x94a3b8 }).stroke({ color: 0x475569, width: 1 });
      g.circle(sx - 2, cy - 4, 2.5).fill({ color: 0x334155 });
      break;
    case "SUBWAY_ENTRANCE":
      g.rect(sx - 12, cy - 18, 24, 16).fill({ color: 0x1e293b }).stroke({ color: 0x818cf8, width: 1.5 });
      g.rect(sx - 13, cy - 22, 26, 5).fill({ color: 0x4f46e5 });
      g.rect(sx - 5, cy - 14, 10, 11).fill({ color: 0x0f172a });
      break;
    case "BUS_STOP":
      g.rect(sx - 10, cy - 18, 20, 4).fill({ color: 0xf59e0b }).stroke({ color: 0x78350f, width: 1 });
      g.rect(sx - 9, cy - 14, 3, 14).fill({ color: 0x475569 });
      g.rect(sx + 6, cy - 14, 3, 14).fill({ color: 0x475569 });
      g.circle(sx + 10, cy - 20, 3.5).fill({ color: 0xfbbf24 }).stroke({ color: 0x78350f, width: 1 });
      break;
    case "FERRY_PIER_SIGN":
      g.rect(sx - 2, cy - 20, 4, 20).fill({ color: 0x334155 });
      g.rect(sx - 10, cy - 22, 20, 8).fill({ color: 0x0891b2 }).stroke({ color: 0x67e8f9, width: 1.2 });
      break;
    case "TICKET_GATE":
      g.rect(sx - 10, cy - 9, 4, 9).fill({ color: 0x94a3b8 });
      g.rect(sx + 6, cy - 9, 4, 9).fill({ color: 0x94a3b8 });
      g.rect(sx - 6, cy - 6, 12, 2.5).fill({ color: 0xef4444 });
      break;
    case "TABLE":
      g.poly([sx, cy - 9, sx + 10, cy - 4, sx, cy + 1, sx - 10, cy - 4]).fill({ color: 0xb45309 }).stroke({ color: 0x78350f, width: 1 });
      g.rect(sx - 7, cy - 3, 2, 5).fill({ color: 0x451a03 });
      g.rect(sx + 5, cy - 3, 2, 5).fill({ color: 0x451a03 });
      break;
    case "CHAIR":
      g.rect(sx - 4, cy - 6, 8, 4).fill({ color: 0x92400e });
      g.rect(sx - 4, cy - 11, 2.5, 7).fill({ color: 0x78350f });
      g.rect(sx + 2, cy - 2, 2, 4).fill({ color: 0x451a03 });
      break;
    case "COUNTER":
      g.poly([sx - 12, cy - 8, sx + 12, cy - 8, sx + 12, cy, sx - 12, cy]).fill({ color: 0x78350f }).stroke({ color: 0x451a03, width: 1 });
      g.rect(sx - 13, cy - 10, 26, 3).fill({ color: 0xd6d3d1 });
      break;
    case "BAR_STOOL":
      g.rect(sx - 1, cy - 7, 2, 7).fill({ color: 0x94a3b8 });
      g.ellipse(sx, cy - 8, 4.5, 2.5).fill({ color: 0xb91c1c });
      break;
    case "BED":
      g.rect(sx - 11, cy - 7, 22, 8).fill({ color: 0x78350f }).stroke({ color: 0x451a03, width: 1 });
      g.rect(sx - 9, cy - 6, 18, 6).fill({ color: 0x3b82f6 });
      g.rect(sx - 9, cy - 6, 6, 5).fill({ color: 0xf8fafc });
      break;
    case "BOOKSHELF":
      g.rect(sx - 9, cy - 18, 18, 18).fill({ color: 0x78350f }).stroke({ color: 0x451a03, width: 1 });
      g.rect(sx - 7, cy - 15, 14, 3).fill({ color: 0xdc2626 });
      g.rect(sx - 7, cy - 10, 14, 3).fill({ color: 0x2563eb });
      g.rect(sx - 7, cy - 5, 14, 3).fill({ color: 0x16a34a });
      break;
    case "SOFA":
      g.roundRect(sx - 11, cy - 8, 22, 8, 2).fill({ color: 0x7f1d1d }).stroke({ color: 0x450a0a, width: 1 });
      g.rect(sx - 11, cy - 12, 22, 5).fill({ color: 0x991b1b });
      break;
    case "DISPLAY_CASE":
      g.rect(sx - 9, cy - 12, 18, 12).fill({ color: 0x334155 }).stroke({ color: 0x67e8f9, width: 1 });
      g.rect(sx - 7, cy - 11, 14, 6).fill({ color: 0xbae6fd, alpha: 0.45 });
      break;
    case "PEW":
      g.rect(sx - 11, cy - 7, 22, 6).fill({ color: 0x78350f }).stroke({ color: 0x451a03, width: 1 });
      g.rect(sx - 11, cy - 10, 22, 3).fill({ color: 0x92400e });
      break;
    case "ALTAR":
      g.rect(sx - 10, cy - 12, 20, 12).fill({ color: 0xcbd5e1 }).stroke({ color: 0x64748b, width: 1 });
      g.rect(sx - 11, cy - 14, 22, 3).fill({ color: 0xfacc15 });
      g.circle(sx - 5, cy - 16, 1.8).fill({ color: 0xfef08a });
      g.circle(sx + 5, cy - 16, 1.8).fill({ color: 0xfef08a });
      break;
    case "WORKBENCH":
      g.rect(sx - 10, cy - 9, 20, 9).fill({ color: 0x57534e }).stroke({ color: 0x292524, width: 1 });
      g.rect(sx - 11, cy - 11, 22, 3).fill({ color: 0xa8a29e });
      break;
    case "FLOWER_STAND":
      g.rect(sx - 8, cy - 9, 16, 9).fill({ color: 0x78350f });
      g.circle(sx - 4, cy - 11, 3).fill({ color: 0xf43f5e });
      g.circle(sx, cy - 12, 3).fill({ color: 0xfacc15 });
      g.circle(sx + 4, cy - 11, 3).fill({ color: 0xc084fc });
      break;
    case "DESK":
      g.rect(sx - 9, cy - 9, 18, 9).fill({ color: 0x92400e }).stroke({ color: 0x451a03, width: 1 });
      g.rect(sx - 6, cy - 11, 5, 3).fill({ color: 0xf8fafc });
      break;
    case "CRATE_STACK":
      g.rect(sx - 8, cy - 11, 16, 11).fill({ color: 0xa16207 }).stroke({ color: 0x422006, width: 1 });
      g.rect(sx - 5, cy - 18, 10, 8).fill({ color: 0xca8a04 }).stroke({ color: 0x422006, width: 1 });
      break;
  }
}

interface ScreenBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function boundsOverlap(a: ScreenBounds, b: ScreenBounds): boolean {
  return a.maxX >= b.minX && a.minX <= b.maxX && a.maxY >= b.minY && a.minY <= b.maxY;
}

interface ChunkEntry {
  container: Container;
  bounds: ScreenBounds;
}

interface BuildingRenderGroup {
  building: BuildingDefinition;
  bounds: ScreenBounds;
  l0Back: Container;
  l0FrontWalls: Container;
  l1: Container;
  l2: Container;
}

interface LayerShellCache {
  undergroundContainer: Container;
  layerContainers: [Container, Container, Container];
  l0Chunks: ChunkEntry[];
  buildingGroups: Map<string, BuildingRenderGroup>;
  fogGraphics: Graphics;
  nightGlowGraphics: Graphics;
  districtOverlayContainer: Container;
  losOverlayGraphics: Graphics;
  losBadgeContainer: Container;
  movementGraphics: Graphics;
  hoverGraphics: Graphics;
  unitContainer: Container;
  worldContainer: Container;
  updateViewportCulling: () => void;
}

/**
 * PixiJS v8 2.5D Isometric/Oblique city renderer supporting:
 * - 3 stacked height layers (Ground, 2nd Floor/Skywalk, Rooftops)
 * - Strict hierarchical Fog of War & LOS ray debug overlay
 * - Per-building smooth roof cutaway when the active unit enters Layer 0/1 interiors
 * - WEGO reachable tile overlay, hover path preview, and planned route rendering
 */
export function IsoMapCanvas({
  map,
  activeUnit,
  otherUnits,
  ownServant = null,
  visibleCivilians = [],
  visibleServants = [],
  debugGmEntities,
  onMoveActiveUnit,
  showGridCoords,
  xRayBuildings,
  dimOtherLayers,
  fogEnabled,
  showLosOverlay,
  showChatRadii = false,
  centerSignal,
  wegoActive = false,
  reachableTiles,
  normalMoveLimit = 10,
  plannedPath = [],
  servantPlannedPath = [],
  plannedStairTarget = null,
  servantPlannedStairTarget = null,
  onPlanTileClick,
  onStepKeyInWego,
  activeControlActor = "MASTER",
  onSelectControlActor,
  targetingPreview = null,
  queuedMasterTarget = null,
  queuedServantTarget = null,
  zocTiles = [],
  visibleTraps = [],
  showTetherRadius = false,
  tetherRange = 15,
  dayPhase = "NIGHT",
  daytimeAlerts = [],
  showDistrictOverlay = false,
  showTransitRoutes = false,
  visibleBoundedFields = [],
  sealedDoorTiles = [],
  showBoundedScanRadius = false,
  smokeClouds = [],
  scorchedZones = [],
  ownMercurySensors = [],
  ownSpySwarm = null,
  insectPlagueZones = [],
  domainVisionOrigin = null,
  extraVisionRadius = 0,
  visibleGroundDrops = [],
  visibleFootprints = [],
  showShopTrafficOverlay = false,
  onCombatTargetClick,
}: IsoMapCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<Application | null>(null);
  const cacheRef = useRef<LayerShellCache | null>(null);
  const cameraStateRef = useRef<{ x: number; y: number; scale: number } | null>(null);
  const visibleTilesRef = useRef<Set<string> | null>(null);
  const controlledZRef = useRef<HeightLayer>(activeUnit.pos.z);
  controlledZRef.current =
    activeControlActor === "SWARM" && ownSpySwarm
      ? ownSpySwarm.pos.z
      : activeControlActor === "SERVANT" && ownServant
        ? ownServant.pos.z
        : activeUnit.pos.z;
  const fogEnabledRef = useRef(fogEnabled);
  fogEnabledRef.current = fogEnabled;
  const dayPhaseRef = useRef(dayPhase);
  dayPhaseRef.current = dayPhase;
  const showDistrictOverlayRef = useRef(showDistrictOverlay);
  showDistrictOverlayRef.current = showDistrictOverlay;
  const [hoverTile, setHoverTile] = useState<{ x: number; y: number; z?: HeightLayer } | null>(null);
  const [hoverRevealedUnit, setHoverRevealedUnit] = useState<{
    pos: GridCoord;
    range: number;
  } | null>(null);
  const [hoverTargetStandee, setHoverTargetStandee] = useState<{
    pos: GridCoord;
    isServant: boolean;
  } | null>(null);

  const interactionOrigin =
    targetingPreview?.actorPos ??
    (activeControlActor === "SWARM" && ownSpySwarm
      ? ownSpySwarm.pos
      : activeControlActor === "SERVANT" && ownServant
        ? ownServant.pos
        : activeUnit.pos);

  const activePosRef = useRef(activeUnit.pos);
  activePosRef.current = activeUnit.pos;
  const ownServantRef = useRef(ownServant);
  ownServantRef.current = ownServant;
  const visibleCiviliansRef = useRef(visibleCivilians);
  visibleCiviliansRef.current = visibleCivilians;
  const visibleServantsRef = useRef(visibleServants);
  visibleServantsRef.current = visibleServants;
  const interactionPosRef = useRef(interactionOrigin);
  interactionPosRef.current = interactionOrigin;
  const onMoveRef = useRef(onMoveActiveUnit);
  onMoveRef.current = onMoveActiveUnit;
  const wegoActiveRef = useRef(wegoActive);
  wegoActiveRef.current = wegoActive;
  const onPlanClickRef = useRef(onPlanTileClick);
  onPlanClickRef.current = onPlanTileClick;
  const targetingPreviewRef = useRef(targetingPreview);
  targetingPreviewRef.current = targetingPreview;
  const onCombatTargetClickRef = useRef(onCombatTargetClick);
  onCombatTargetClickRef.current = onCombatTargetClick;
  const activeControlActorRef = useRef(activeControlActor);
  activeControlActorRef.current = activeControlActor;
  const onSelectControlActorRef = useRef(onSelectControlActor);
  onSelectControlActorRef.current = onSelectControlActor;
  const onStepKeyRef = useRef(onStepKeyInWego);
  onStepKeyRef.current = onStepKeyInWego;
  const showGridRef = useRef(showGridCoords);
  showGridRef.current = showGridCoords;

  // Build static isometric map scene
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let destroyed = false;
    const app = new Application();

    const initPixi = async () => {
      await app.init({
        resizeTo: host,
        background: "#090c12",
        antialias: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
      });

      if (destroyed) {
        app.destroy(true, { children: true });
        return;
      }

      host.innerHTML = "";
      host.appendChild(app.canvas);
      appRef.current = app;

      const worldContainer = new Container();
      worldContainer.sortableChildren = true;

      if (cameraStateRef.current) {
        worldContainer.x = cameraStateRef.current.x;
        worldContainer.y = cameraStateRef.current.y;
        worldContainer.scale.set(cameraStateRef.current.scale);
      } else {
        const spawnScreen = isoToScreen(
          activePosRef.current.x,
          activePosRef.current.y,
          activePosRef.current.z,
        );
        worldContainer.x = host.clientWidth / 2 - spawnScreen.sx;
        worldContainer.y = host.clientHeight / 2 - spawnScreen.sy;
      }

      const undergroundContainer = new Container();
      const undergroundG = new Graphics();
      undergroundContainer.addChild(undergroundG);
      undergroundContainer.zIndex = -5;
      undergroundContainer.visible = false;

      if (map.undergroundLayer) {
        for (let sum = 0; sum <= (map.width - 1) + (map.height - 1); sum++) {
          for (let x = 0; x < map.width; x++) {
            const y = sum - x;
            if (y < 0 || y >= map.height) continue;
            const tile = map.undergroundLayer[y][x];
            if (tile === "EMPTY") continue;
            const { sx, sy } = isoToScreen(x, y, -1);
            if (tile === "WALL") {
              drawWallPrism(
                undergroundG,
                sx,
                sy,
                LAYER_Z_PX - 10,
                0x334155,
                0x1e293b,
                0x0f172a,
                0x475569,
              );
            } else {
              const palette = TILE_COLORS[tile];
              const isStair = tile === "STAIRS_UP" || tile === "STAIRS_DOWN";
              undergroundG
                .poly(drawDiamondPoints(sx, sy))
                .fill({ color: palette.fill })
                .stroke({
                  color: isStair ? palette.stroke : palette.stroke,
                  width: isStair ? 2 : 0.8,
                  alpha: isStair ? 0.95 : 0.65,
                });
              if (tile === "RAIL_TRACK") {
                undergroundG
                  .moveTo(sx - 10, sy + TILE_H / 2 - 3)
                  .lineTo(sx + 10, sy + TILE_H / 2 + 3)
                  .stroke({ color: 0x64748b, width: 1.4, alpha: 0.75 });
              }
            }
          }
        }
        if (map.props) {
          for (const prop of map.props) {
            if (prop.z !== -1) continue;
            const { sx, sy } = isoToScreen(prop.x, prop.y, -1);
            drawPropIsometric(undergroundG, prop, sx, sy);
          }
        }
      }

      const layer0 = new Container();
      const layer1 = new Container();
      const layer2 = new Container();
      layer0.zIndex = 0;
      layer1.zIndex = 10;
      layer2.zIndex = 20;

      const CHUNK_SIZE = 12;
      const chunksX = Math.ceil(map.width / CHUNK_SIZE);
      const chunksY = Math.ceil(map.height / CHUNK_SIZE);
      const l0Chunks: ChunkEntry[] = [];
      const chunkMap = new Map<string, { container: Container; graphics: Graphics; bounds: ScreenBounds }>();

      for (let cy = 0; cy < chunksY; cy++) {
        for (let cx = 0; cx < chunksX; cx++) {
          const x0 = cx * CHUNK_SIZE;
          const y0 = cy * CHUNK_SIZE;
          const x1 = Math.min(map.width - 1, x0 + CHUNK_SIZE - 1);
          const y1 = Math.min(map.height - 1, y0 + CHUNK_SIZE - 1);
          const top = isoToScreen(x0, y0, 0);
          const right = isoToScreen(x1, y0, 0);
          const bottom = isoToScreen(x1, y1, 0);
          const left = isoToScreen(x0, y1, 0);
          const bounds: ScreenBounds = {
            minX: left.sx - TILE_W,
            maxX: right.sx + TILE_W,
            minY: top.sy - 64,
            maxY: bottom.sy + TILE_H + 32,
          };
          const container = new Container();
          const graphics = new Graphics();
          container.addChild(graphics);
          layer0.addChild(container);
          l0Chunks.push({ container, bounds });
          chunkMap.set(`${cx},${cy}`, { container, graphics, bounds });
        }
      }

      const buildingGroups = new Map<string, BuildingRenderGroup>();
      const buildingGraphicsMap = new Map<
        string,
        {
          l0BackG: Graphics;
          l0FrontG: Graphics;
          l1G: Graphics;
          l2G: Graphics;
        }
      >();

      const streetLayer1Group = new Container();
      const streetLayer1G = new Graphics();
      streetLayer1Group.addChild(streetLayer1G);
      const streetLayer2Group = new Container();
      const streetLayer2G = new Graphics();
      streetLayer2Group.addChild(streetLayer2G);
      layer1.addChild(streetLayer1Group);
      layer2.addChild(streetLayer2Group);

      for (const b of map.buildings) {
        const l0Back = new Container();
        const l0FrontWalls = new Container();
        const l1 = new Container();
        const l2 = new Container();
        const l0BackG = new Graphics();
        const l0FrontG = new Graphics();
        const l1G = new Graphics();
        const l2G = new Graphics();
        l0Back.addChild(l0BackG);
        l0FrontWalls.addChild(l0FrontG);
        l1.addChild(l1G);
        l2.addChild(l2G);
        layer0.addChild(l0Back);
        layer0.addChild(l0FrontWalls);
        layer1.addChild(l1);
        layer2.addChild(l2);

        const top = isoToScreen(b.x, b.y, 2);
        const right = isoToScreen(b.x + b.width - 1, b.y, 2);
        const bottom = isoToScreen(b.x + b.width - 1, b.y + b.height - 1, 0);
        const left = isoToScreen(b.x, b.y + b.height - 1, 0);
        const bounds: ScreenBounds = {
          minX: left.sx - TILE_W,
          maxX: right.sx + TILE_W,
          minY: top.sy - 48,
          maxY: bottom.sy + TILE_H + 32,
        };

        buildingGroups.set(b.id, { building: b, bounds, l0Back, l0FrontWalls, l1, l2 });
        buildingGraphicsMap.set(b.id, { l0BackG, l0FrontG, l1G, l2G });
      }

      const coordStyle = new TextStyle({
        fontSize: 9,
        fill: "#9aa5b8",
        fontFamily: "monospace",
      });

      const buildingLabelStyle = new TextStyle({
        fontSize: 10,
        fontWeight: "bold",
        fill: "#f4ecd8",
        fontFamily: "sans-serif",
        dropShadow: { color: "#000000", alpha: 0.85, distance: 1, blur: 2 },
      });

      const stairBadgeStyleUp = new TextStyle({
        fontSize: 9,
        fontWeight: "bold",
        fill: "#fef08a",
        fontFamily: "monospace",
        dropShadow: { color: "#000000", alpha: 0.9, distance: 1, blur: 2 },
      });

      const stairBadgeStyleDown = new TextStyle({
        fontSize: 9,
        fontWeight: "bold",
        fill: "#a5f3fc",
        fontFamily: "monospace",
        dropShadow: { color: "#000000", alpha: 0.9, distance: 1, blur: 2 },
      });

      for (let sum = 0; sum <= (map.width - 1) + (map.height - 1); sum++) {
        for (let x = 0; x < map.width; x++) {
          const y = sum - x;
          if (y < 0 || y >= map.height) continue;

          const building: BuildingDefinition | undefined = getBuildingAt(map, x, y);
          const cx = Math.floor(x / CHUNK_SIZE);
          const cy = Math.floor(y / CHUNK_SIZE);
          const chunk = chunkMap.get(`${cx},${cy}`)!;

          for (const z of [0, 1, 2] as const) {
            const tile = map.layers[z][y][x];
            if (tile === "EMPTY") continue;

            const { sx, sy } = isoToScreen(x, y, z);
            const isFrontWall =
              tile === "WALL" &&
              building !== undefined &&
              (x === building.x + building.width - 1 || y === building.y + building.height - 1);

            const bg = building ? buildingGraphicsMap.get(building.id) : undefined;
            const targetGraphics =
              z === 0
                ? isFrontWall && bg
                  ? bg.l0FrontG
                  : building && bg && tile === "WALL"
                    ? bg.l0BackG
                    : chunk.graphics
                : z === 1
                  ? bg
                    ? bg.l1G
                    : streetLayer1G
                  : bg
                    ? bg.l2G
                    : streetLayer2G;

            const targetContainer =
              z === 0
                ? chunk.container
                : z === 1
                  ? building
                    ? buildingGroups.get(building.id)!.l1
                    : streetLayer1Group
                  : building
                    ? buildingGroups.get(building.id)!.l2
                    : streetLayer2Group;

            if (tile === "WALL") {
              const wallCol = building?.wallColor ?? 0x2c3444;
              drawWallPrism(
                targetGraphics,
                sx,
                sy,
                LAYER_Z_PX - 6,
                wallCol + 0x101010,
                wallCol,
                Math.max(0, wallCol - 0x0b0b0b),
                0x64748b,
              );
              if (isFrontWall && building && z === 0) {
                const isSouthWall = y === building.y + building.height - 1;
                const isEastWall = x === building.x + building.width - 1;
                const midX = building.x + Math.floor(building.width / 2);
                const midY = building.y + Math.floor(building.height / 2);
                if (building.isLockedPreset && ((isSouthWall && x === midX) || (isEastWall && y === midY))) {
                  targetGraphics
                    .rect(sx - 7, sy - 10, 14, 18)
                    .fill({ color: 0x334155 })
                    .stroke({ color: 0x94a3b8, width: 1 });
                } else if ((x + y) % 2 === 0) {
                  targetGraphics
                    .rect(sx - 5, sy - 10, 10, 7)
                    .fill({ color: 0x38bdf8, alpha: 0.25 })
                    .stroke({ color: 0x94a3b8, width: 0.8 });
                }
              }
            } else {
              const palette = TILE_COLORS[tile];
              const fillColor =
                tile === "ROOF" && building ? building.roofColor : palette.fill;
              const strokeColor =
                tile === "ROOF" && building ? 0x8b7d7b : palette.stroke;

              const isStair = tile === "STAIRS_UP" || tile === "STAIRS_DOWN";
              targetGraphics
                .poly(drawDiamondPoints(sx, sy))
                .fill({ color: fillColor })
                .stroke({
                  color: isStair ? strokeColor : showGridRef.current ? 0x94a3b8 : strokeColor,
                  width: isStair ? 2 : showGridRef.current ? 1.0 : 0.7,
                  alpha: isStair ? 0.95 : showGridRef.current ? 0.42 : 0.6,
                });

              if (tile === "WATER" && (x + y) % 4 === 0) {
                targetGraphics
                  .moveTo(sx - 8, sy + TILE_H / 2)
                  .lineTo(sx + 8, sy + TILE_H / 2)
                  .stroke({ color: 0x38bdf8, width: 1, alpha: 0.22 });
              }

              if (z > 0) {
                const slabColor = z === 2 ? 0x2e2729 : 0x262e3d;
                targetGraphics
                  .poly([
                    sx - TILE_W / 2,
                    sy + TILE_H / 2,
                    sx,
                    sy + TILE_H,
                    sx,
                    sy + TILE_H + 6,
                    sx - TILE_W / 2,
                    sy + TILE_H / 2 + 6,
                  ])
                  .fill({ color: slabColor });
                targetGraphics
                  .poly([
                    sx,
                    sy + TILE_H,
                    sx + TILE_W / 2,
                    sy + TILE_H / 2,
                    sx + TILE_W / 2,
                    sy + TILE_H / 2 + 6,
                    sx,
                    sy + TILE_H + 6,
                  ])
                  .fill({ color: Math.max(0, slabColor - 0x0a0a0a) });
              }

              if (tile === "STAIRS_UP" || tile === "STAIRS_DOWN") {
                const badge = new Text({
                  text: tile === "STAIRS_UP" ? "▲ UP" : "▼ DN",
                  style: tile === "STAIRS_UP" ? stairBadgeStyleUp : stairBadgeStyleDown,
                });
                badge.anchor.set(0.5);
                badge.x = sx;
                badge.y = sy + TILE_H / 2;
                targetContainer.addChild(badge);
              }
            }

            if (showGridRef.current && z === 0 && tile !== "WALL") {
              const coordLabel = new Text({ text: `${x},${y}`, style: coordStyle });
              coordLabel.anchor.set(0.5);
              coordLabel.x = sx;
              coordLabel.y = sy + TILE_H / 2;
              coordLabel.alpha = 0.65;
              chunk.container.addChild(coordLabel);
            }
          }
        }
      }

      if (map.leylines) {
        for (const ley of map.leylines) {
          const cx = Math.floor(ley.center.x / CHUNK_SIZE);
          const cy = Math.floor(ley.center.y / CHUNK_SIZE);
          const chunk = chunkMap.get(`${cx},${cy}`);
          if (chunk) {
            const { sx, sy } = isoToScreen(ley.center.x, ley.center.y, 0);
            const rPx = ley.radius * (TILE_W * 0.48);
            chunk.graphics
              .ellipse(sx, sy + TILE_H / 2, rPx, rPx * 0.5)
              .fill({ color: 0x06b6d4, alpha: 0.1 })
              .stroke({ color: 0x22d3ee, width: 2, alpha: 0.65 });
            chunk.graphics
              .ellipse(sx, sy + TILE_H / 2, rPx * 0.55, rPx * 0.275)
              .stroke({ color: 0xa855f7, width: 1.5, alpha: 0.7 });
          }
        }
      }

      if (map.props && map.props.length > 0) {
        const sortedProps = [...map.props].sort((a, b) => a.z - b.z || a.x + a.y - (b.x + b.y));
        for (const prop of sortedProps) {
          const { sx, sy } = isoToScreen(prop.x, prop.y, prop.z);
          if (prop.buildingId) {
            const bg = buildingGraphicsMap.get(prop.buildingId);
            if (bg) {
              const g = prop.z === 0 ? bg.l0BackG : prop.z === 1 ? bg.l1G : bg.l2G;
              drawPropIsometric(g, prop, sx, sy);
            }
          } else if (prop.z === 2) {
            const b = getBuildingAt(map, prop.x, prop.y);
            const bg = b ? buildingGraphicsMap.get(b.id) : undefined;
            drawPropIsometric(bg ? bg.l2G : streetLayer2G, prop, sx, sy);
          } else {
            const cx = Math.floor(prop.x / CHUNK_SIZE);
            const cy = Math.floor(prop.y / CHUNK_SIZE);
            const chunk = chunkMap.get(`${cx},${cy}`);
            if (chunk) {
              drawPropIsometric(chunk.graphics, prop, sx, sy);
            }
          }
        }
      }

      for (const b of map.buildings) {
        if (!isPublicNamedBuilding(b)) continue;
        const centerX = b.x + Math.floor(b.width / 2);
        const centerY = b.y + Math.floor(b.height / 2);
        const labelPos = isoToScreen(centerX, centerY, 2);
        const label = new Text({ text: b.name.split(" (")[0], style: buildingLabelStyle });
        label.anchor.set(0.5);
        label.x = labelPos.sx;
        label.y = labelPos.sy + TILE_H / 2 - 4;
        const group = buildingGroups.get(b.id);
        group?.l2.addChild(label);
      }

      const fogGraphics = new Graphics();
      fogGraphics.zIndex = 21;

      const nightGlowGraphics = new Graphics();
      nightGlowGraphics.zIndex = 22;

      const losOverlayGraphics = new Graphics();
      losOverlayGraphics.zIndex = 23;

      const districtOverlayContainer = new Container();
      districtOverlayContainer.zIndex = 24;

      const movementGraphics = new Graphics();
      movementGraphics.zIndex = 24;

      const hoverGraphics = new Graphics();
      hoverGraphics.zIndex = 25;

      const unitContainer = new Container();
      unitContainer.zIndex = 30;
      unitContainer.sortableChildren = true;

      const losBadgeContainer = new Container();
      losBadgeContainer.zIndex = 35;

      worldContainer.addChild(
        undergroundContainer,
        layer0,
        layer1,
        layer2,
        fogGraphics,
        nightGlowGraphics,
        losOverlayGraphics,
        districtOverlayContainer,
        movementGraphics,
        hoverGraphics,
        unitContainer,
        losBadgeContainer,
      );
      app.stage.addChild(worldContainer);

      const updateViewportCulling = () => {
        const scale = worldContainer.scale.x || 1;
        const margin = 260;
        const viewBounds: ScreenBounds = {
          minX: (-worldContainer.x) / scale - margin,
          maxX: (host.clientWidth - worldContainer.x) / scale + margin,
          minY: (-worldContainer.y) / scale - margin,
          maxY: (host.clientHeight - worldContainer.y) / scale + margin,
        };

        for (const chunk of l0Chunks) {
          chunk.container.visible = boundsOverlap(chunk.bounds, viewBounds);
        }
        for (const bg of buildingGroups.values()) {
          const vis = boundsOverlap(bg.bounds, viewBounds);
          bg.l0Back.visible = vis;
          bg.l0FrontWalls.visible = vis;
          bg.l1.visible = vis;
          bg.l2.visible = vis;
        }

        cameraStateRef.current = {
          x: worldContainer.x,
          y: worldContainer.y,
          scale,
        };

        const fogZ: HeightLayer = controlledZRef.current === -1 ? -1 : 0;
        fogGraphics.clear();
        const visSet = visibleTilesRef.current;
        if (fogEnabledRef.current && visSet) {
          const corners = [
            screenToIso(viewBounds.minX, viewBounds.minY, fogZ),
            screenToIso(viewBounds.maxX, viewBounds.minY, fogZ),
            screenToIso(viewBounds.minX, viewBounds.maxY, fogZ),
            screenToIso(viewBounds.maxX, viewBounds.maxY, fogZ),
          ];
          const minTileX = Math.max(0, Math.min(...corners.map((c) => c.x)) - 2);
          const maxTileX = Math.min(map.width - 1, Math.max(...corners.map((c) => c.x)) + 2);
          const minTileY = Math.max(0, Math.min(...corners.map((c) => c.y)) - 2);
          const maxTileY = Math.min(map.height - 1, Math.max(...corners.map((c) => c.y)) + 2);

          for (let y = minTileY; y <= maxTileY; y++) {
            for (let x = minTileX; x <= maxTileX; x++) {
              if (!visSet.has(tileKey(x, y, fogZ))) {
                const { sx, sy } = isoToScreen(x, y, fogZ);
                fogGraphics.poly(drawDiamondPoints(sx, sy)).fill({ color: 0x050811, alpha: 0.46 });
              }
            }
          }
        }

        nightGlowGraphics.clear();
        if (dayPhaseRef.current === "NIGHT" && map.props) {
          for (const prop of map.props) {
            if (prop.kind !== "LAMP_POST" && prop.kind !== "LIGHTHOUSE_BEACON") continue;
            const { sx, sy } = isoToScreen(prop.x, prop.y, prop.z);
            if (
              sx < viewBounds.minX ||
              sx > viewBounds.maxX ||
              sy < viewBounds.minY ||
              sy > viewBounds.maxY
            ) {
              continue;
            }
            nightGlowGraphics
              .ellipse(sx, sy + TILE_H / 2, prop.kind === "LIGHTHOUSE_BEACON" ? 68 : 42, prop.kind === "LIGHTHOUSE_BEACON" ? 34 : 21)
              .fill({ color: prop.kind === "LIGHTHOUSE_BEACON" ? 0x22d3ee : 0xfef08a, alpha: 0.1 });
          }
        }
      };

      cacheRef.current = {
        undergroundContainer,
        layerContainers: [layer0, layer1, layer2],
        l0Chunks,
        buildingGroups,
        fogGraphics,
        nightGlowGraphics,
        districtOverlayContainer,
        losOverlayGraphics,
        losBadgeContainer,
        movementGraphics,
        hoverGraphics,
        unitContainer,
        worldContainer,
        updateViewportCulling,
      };
      updateViewportCulling();
    };

    void initPixi();

    return () => {
      destroyed = true;
      cacheRef.current = null;
      if (appRef.current) {
        appRef.current.destroy(true, { children: true });
        appRef.current = null;
      }
    };
  }, [map, showGridCoords]);

  // Update Fog of War, LOS overlay, roof cutaway, and both units dynamically
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;

    const unitPos = activeUnit.pos;
    const controlledPos =
      activeControlActor === "SWARM" && ownSpySwarm
        ? ownSpySwarm.pos
        : activeControlActor === "SERVANT" && ownServant
          ? ownServant.pos
          : activeUnit.pos;
    const activeBuilding = getBuildingAt(map, controlledPos.x, controlledPos.y);
    const activeSmokeKeys = computeSmokeBlockedTileKeys(smokeClouds);
    let visibleTiles: Set<string> | null = null;
    if (fogEnabled || showLosOverlay) {
      visibleTiles = computeVisibleTiles(
        map,
        unitPos,
        undefined,
        activeSmokeKeys,
        extraVisionRadius,
      );
      if (ownServant) {
        for (const k of computeVisibleTiles(
          map,
          ownServant.pos,
          undefined,
          activeSmokeKeys,
          extraVisionRadius,
        )) {
          visibleTiles.add(k);
        }
      }
      if (domainVisionOrigin) {
        for (const k of computeVisibleTiles(
          map,
          domainVisionOrigin,
          undefined,
          activeSmokeKeys,
          Math.max(3, extraVisionRadius),
        )) {
          visibleTiles.add(k);
        }
      }
      for (const s of ownMercurySensors) {
        for (let dy = -s.radius; dy <= s.radius; dy++) {
          for (let dx = -s.radius; dx <= s.radius; dx++) {
            if (Math.hypot(dx, dy) > s.radius + 0.5) continue;
            const tx = s.pos.x + dx;
            const ty = s.pos.y + dy;
            if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
            visibleTiles.add(tileKey(tx, ty, s.pos.z));
          }
        }
      }
      if (ownSpySwarm && ownSpySwarm.turnsRemaining > 0) {
        for (let dy = -ownSpySwarm.visionRadius; dy <= ownSpySwarm.visionRadius; dy++) {
          for (let dx = -ownSpySwarm.visionRadius; dx <= ownSpySwarm.visionRadius; dx++) {
            if (Math.hypot(dx, dy) > ownSpySwarm.visionRadius + 0.25) continue;
            const tx = ownSpySwarm.pos.x + dx;
            const ty = ownSpySwarm.pos.y + dy;
            if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
            const pt: GridCoord = { x: tx, y: ty, z: ownSpySwarm.pos.z };
            if (hasLineOfSight(map, ownSpySwarm.pos, pt, undefined, activeSmokeKeys, 0).visible) {
              visibleTiles.add(tileKey(tx, ty, ownSpySwarm.pos.z));
            }
          }
        }
      }
    }

    visibleTilesRef.current = visibleTiles;

    const isUnderground = controlledPos.z === -1;
    cache.undergroundContainer.visible = isUnderground;
    for (let z = 0; z < 3; z++) {
      const container = cache.layerContainers[z];
      container.visible = !isUnderground;
      if (!dimOtherLayers) {
        container.alpha = 1;
      } else {
        container.alpha = z === controlledPos.z ? 1 : z < controlledPos.z ? 0.45 : 0.2;
      }
    }

    // Smooth roof & front-wall cutaway when active controlled unit is inside a building
    for (const b of map.buildings) {
      const bg = cache.buildingGroups.get(b.id);
      if (!bg) continue;
      const isInsideThisBuilding = activeBuilding?.id === b.id;

      bg.l0FrontWalls.alpha =
        controlledPos.z < 2 && (xRayBuildings || isInsideThisBuilding) ? 0.28 : 1;

      if (xRayBuildings) {
        bg.l1.alpha = controlledPos.z === 1 && isInsideThisBuilding ? 1 : 0.25;
        bg.l2.alpha = 0.14;
      } else if (controlledPos.z === 0 && isInsideThisBuilding) {
        bg.l1.alpha = 0.12;
        bg.l2.alpha = 0.08;
      } else if (controlledPos.z === 1 && isInsideThisBuilding) {
        bg.l1.alpha = 1;
        bg.l2.alpha = 0.08;
      } else {
        bg.l1.alpha = 1;
        bg.l2.alpha = 1;
      }
    }

    cache.updateViewportCulling();

    // Redraw active unit and all visible remote/other units
    const { unitContainer, losOverlayGraphics, losBadgeContainer } = cache;
    unitContainer.removeChildren();
    unitContainer.addChild(createStandeeGraphic(activeUnit, false));

    losOverlayGraphics.clear();
    losBadgeContainer.removeChildren();

    // Active Control Halo under whichever unit you are controlling (Master = gold, Servant = cyan)
    if (wegoActive) {
      const haloPos = isoToScreen(controlledPos.x, controlledPos.y, controlledPos.z);
      const haloColor =
        activeControlActor === "SERVANT" && ownServant ? 0x22d3ee : 0xfacc15;
      losOverlayGraphics
        .ellipse(haloPos.sx, haloPos.sy + TILE_H / 2 + 2, 20, 10.5)
        .stroke({ color: haloColor, width: 2.2, alpha: 0.92 });
    }

    if (showLosOverlay && visibleTiles) {
      for (const k of visibleTiles) {
        const [xs, ys, zs] = k.split(",");
        const x = Number(xs);
        const y = Number(ys);
        const z = Number(zs) as HeightLayer;
        if (z !== controlledPos.z) continue;
        const { sx, sy } = isoToScreen(x, y, z);
        losOverlayGraphics
          .poly(drawDiamondPoints(sx, sy))
          .stroke({ color: 0x38bdf8, width: 1.2, alpha: 0.45 });
      }
    }

    if (showChatRadii) {
      const r = Math.ceil(CHAT_SPEECH_RADIUS);
      const minX = Math.max(0, unitPos.x - r);
      const maxX = Math.min(map.width - 1, unitPos.x + r);
      const minY = Math.max(0, unitPos.y - r);
      const maxY = Math.min(map.height - 1, unitPos.y + r);
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (getTileAt(map, x, y, unitPos.z) === "EMPTY") continue;
          const dist = Math.hypot(x - unitPos.x, y - unitPos.y);
          if (dist > CHAT_SPEECH_RADIUS) continue;
          const { sx, sy } = isoToScreen(x, y, unitPos.z);
          const inWhisper = dist <= CHAT_WHISPER_RADIUS;
          losOverlayGraphics
            .poly(drawDiamondPoints(sx, sy))
            .fill({ color: inWhisper ? 0xa855f7 : 0x38bdf8, alpha: inWhisper ? 0.16 : 0.08 })
            .stroke({ color: inWhisper ? 0xa855f7 : 0x38bdf8, width: 1.2, alpha: 0.55 });
        }
      }
    }

    if (showTetherRadius && ownServant) {
      const minX = Math.max(0, unitPos.x - tetherRange);
      const maxX = Math.min(map.width - 1, unitPos.x + tetherRange);
      const minY = Math.max(0, unitPos.y - tetherRange);
      const maxY = Math.min(map.height - 1, unitPos.y + tetherRange);
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (getTileAt(map, x, y, unitPos.z) === "EMPTY") continue;
          const manhattan = Math.abs(x - unitPos.x) + Math.abs(y - unitPos.y);
          if (manhattan !== tetherRange) continue;
          const { sx, sy } = isoToScreen(x, y, unitPos.z);
          losOverlayGraphics
            .poly(drawDiamondPoints(sx, sy))
            .fill({ color: 0x06b6d4, alpha: 0.1 })
            .stroke({ color: 0x22d3ee, width: 1.6, alpha: 0.72 });
        }
      }
    }

    if (ownServant) {
      unitContainer.addChild(
        createServantStandeeGraphic({
          pos: ownServant.pos,
          visualState: "REVEALED",
          servantClass: ownServant.servantClass,
          trueName: ownServant.trueName,
          isOwn: true,
          hp: ownServant.hp,
          hpMax: ownServant.hpMax,
          shield: ownServant.shield,
        }),
      );
    }

    if (wegoActive) {
      for (const srv of visibleServants) {
        unitContainer.addChild(
          createServantStandeeGraphic({
            pos: srv.pos,
            visualState: srv.visualState,
            servantClass: srv.servantClass,
            trueName: srv.trueName,
            isOwn: false,
            sensorDetected: srv.sensorDetected,
            plagueRevealed: srv.plagueRevealed,
            hp: srv.hp,
            hpMax: srv.hpMax,
            shield: srv.shield,
          }),
        );
      }

      if (debugGmEntities && debugGmEntities.length > 0) {
        const visibleSet = new Set(visibleCivilians.map((c) => c.publicEntityId));
        for (const gm of debugGmEntities) {
          const inLos = !fogEnabled || visibleSet.has(gm.publicEntityId);
          unitContainer.addChild(
            createStandeeGraphic(
              {
                pos: gm.pos,
                label: gm.displayName ?? "NPC",
                bodyColor: gm.entityKind === "PLAYER" ? 0xdc2626 : 0x475569,
                ringColor: gm.entityKind === "PLAYER" ? 0xef4444 : 0x94a3b8,
                appearanceId: gm.appearanceId,
                hideLabel: true,
                sprintedLastTurn: gm.sprintedLastTurn,
                gmTag: {
                  kind: gm.entityKind,
                  text:
                    gm.entityKind === "PLAYER"
                      ? `PLAYER: ${gm.displayName ?? "?"}`
                      : "NPC",
                },
              },
              !inLos,
            ),
          );
        }
      } else {
        for (const civ of visibleCivilians) {
          unitContainer.addChild(
            createStandeeGraphic(
              {
                pos: civ.pos,
                label: "",
                bodyColor: 0x475569,
                ringColor: 0x94a3b8,
                appearanceId: civ.appearanceId,
                hideLabel: true,
                sprintedLastTurn: civ.sprintedLastTurn,
                highlightedMasterName: civ.highlightedMasterName,
                sensorDetected: civ.sensorDetected,
                plagueRevealed: civ.plagueRevealed,
                hp: civ.hp,
                hpMax: civ.hpMax,
                shield: civ.shield,
              },
              false,
            ),
          );
        }
      }
    } else {
      for (const rival of otherUnits) {
        const losResult = hasLineOfSight(map, unitPos, rival.pos);
        const canSeeRival = !fogEnabled || losResult.visible;

        if (canSeeRival) {
          unitContainer.addChild(createStandeeGraphic(rival, false));
        } else if (showLosOverlay) {
          // Show ghostly silhouette ONLY when LOS debug overlay is active
          unitContainer.addChild(createStandeeGraphic(rival, true));
        }

        if (showLosOverlay) {
          const startPt = isoToScreen(unitPos.x, unitPos.y, unitPos.z);
          const endPt = isoToScreen(rival.pos.x, rival.pos.y, rival.pos.z);
          const rayColor = losResult.visible ? 0x22c55e : 0xef4444;

          losOverlayGraphics
            .moveTo(startPt.sx, startPt.sy + TILE_H / 2 - 16)
            .lineTo(endPt.sx, endPt.sy + TILE_H / 2 - 16)
            .stroke({ color: rayColor, width: 2.5, alpha: 0.9 });

          const badge = new Text({
            text: losResult.visible
              ? `${rival.label}: VISIBLE`
              : `${rival.label}: ${losResult.reason}`,
            style: new TextStyle({
              fontSize: 11,
              fontWeight: "bold",
              fill: losResult.visible ? "#4ade80" : "#f87171",
              fontFamily: "monospace",
              dropShadow: { color: "#000000", alpha: 0.95, distance: 1, blur: 3 },
            }),
          });
          badge.anchor.set(0.5);
          badge.x = (startPt.sx + endPt.sx) / 2;
          badge.y = (startPt.sy + endPt.sy) / 2 - 24;
          losBadgeContainer.addChild(badge);
        }
      }
    }
  }, [
    map,
    activeUnit,
    otherUnits,
    ownServant,
    wegoActive,
    visibleCivilians,
    visibleServants,
    debugGmEntities,
    xRayBuildings,
    dimOtherLayers,
    fogEnabled,
    smokeClouds,
    ownMercurySensors,
    ownSpySwarm,
    domainVisionOrigin,
    extraVisionRadius,
    showLosOverlay,
    showChatRadii,
    showTetherRadius,
    tetherRange,
    activeControlActor,
  ]);

  // Center camera on active unit when triggered
  useEffect(() => {
    const cache = cacheRef.current;
    const host = hostRef.current;
    if (!cache || !host || centerSignal === 0) return;

    const pos = isoToScreen(activePosRef.current.x, activePosRef.current.y, activePosRef.current.z);
    const scale = cache.worldContainer.scale.x;
    cache.worldContainer.x = host.clientWidth / 2 - pos.sx * scale;
    cache.worldContainer.y = host.clientHeight / 2 - pos.sy * scale;
    cache.updateViewportCulling();
  }, [centerSignal]);

  // District, Leyline, Preset & Public Transit Debug Overlay (Subphases 2.1.1 & 2.1.2)
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    const { districtOverlayContainer } = cache;
    districtOverlayContainer.removeChildren();
    if (!showDistrictOverlay && !showTransitRoutes && !showShopTrafficOverlay) return;

    const g = new Graphics();
    districtOverlayContainer.addChild(g);

    if (showShopTrafficOverlay) {
      for (const b of map.buildings) {
        if (!b.shopType) continue;
        const tier = getShopNpcTrafficTier(map, b);
        const shopName = SHOP_DEFINITIONS[b.shopType as ShopType]?.name ?? b.name;
        const fill =
          tier === "HIGH" ? 0x10b981 : tier === "LOW" ? 0xf59e0b : 0xf43f5e;
        const cx = b.x + Math.floor(b.width / 2);
        const cy = b.y + Math.floor(b.height / 2);
        const p = isoToScreen(cx, cy, 2);
        g.circle(p.sx, p.sy + TILE_H / 2 - 22, 6).fill({ color: fill, alpha: 0.9 });
        const badge = new Text({
          text: `${shopName.split("—")[1]?.trim() ?? b.shopType}: ${tier} NPCs`,
          style: new TextStyle({
            fontFamily: "Inter, system-ui, sans-serif",
            fontSize: 10,
            fontWeight: "bold",
            fill: 0xfef08a,
            stroke: { color: 0x05080f, width: 3 },
          }),
        });
        badge.anchor.set(0.5);
        badge.x = p.sx;
        badge.y = p.sy + TILE_H / 2 - 34;
        districtOverlayContainer.addChild(badge);
      }
    }

    if (showTransitRoutes && map.transitRoutes && map.transitStations) {
      const stationMap = new Map(map.transitStations.map((s) => [s.id, s]));
      for (const route of map.transitRoutes) {
        const pts = route.stationIds
          .map((id) => stationMap.get(id))
          .filter((s): s is NonNullable<typeof s> => Boolean(s));
        if (pts.length < 2) continue;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i];
          const b = pts[i + 1] ?? (route.isLoop ? pts[0] : undefined);
          if (!b) break;
          const pA = isoToScreen(a.pos.x, a.pos.y, a.pos.z);
          const pB = isoToScreen(b.pos.x, b.pos.y, b.pos.z);
          g.moveTo(pA.sx, pA.sy + TILE_H / 2)
            .lineTo(pB.sx, pB.sy + TILE_H / 2)
            .stroke({ color: route.color, width: 3.5, alpha: 0.85 });
        }
      }
      for (const st of map.transitStations) {
        const col = st.mode === "SUBWAY" ? 0x818cf8 : st.mode === "BUS" ? 0xf59e0b : 0x22d3ee;
        const p = isoToScreen(st.pos.x, st.pos.y, st.pos.z);
        g.circle(p.sx, p.sy + TILE_H / 2, 7)
          .fill({ color: col, alpha: 0.9 })
          .stroke({ color: 0xffffff, width: 1.5 });
      }
    }

    if (!showDistrictOverlay) return;

    if (map.sectors) {
      for (const s of map.sectors) {
        if (s.hexVertices && s.hexVertices.length === 6) {
          const pts: number[] = [];
          for (const v of s.hexVertices) {
            const p = isoToScreen(v.x, v.y, 0);
            pts.push(p.sx, p.sy);
          }
          g.poly(pts).stroke({
            color: s.accentColor,
            width: 2.5,
            alpha: 0.78,
          });
        } else {
          const { x, y, width, height } = s.bounds;
          const p1 = isoToScreen(x, y, 0);
          const p2 = isoToScreen(x + width, y, 0);
          const p3 = isoToScreen(x + width, y + height, 0);
          const p4 = isoToScreen(x, y + height, 0);
          g.poly([p1.sx, p1.sy, p2.sx, p2.sy, p3.sx, p3.sy, p4.sx, p4.sy]).stroke({
            color: s.accentColor,
            width: 2.5,
            alpha: 0.75,
          });
        }

        const cPos = isoToScreen(s.centerPoint.x, s.centerPoint.y, 2);
        const label = new Text({
          text: `S${s.id}: ${s.name} [Preset ${s.presetCode}]`,
          style: new TextStyle({
            fontSize: 12,
            fontWeight: "bold",
            fill: "#fde68a",
            fontFamily: "sans-serif",
            dropShadow: { color: "#000000", alpha: 0.9, distance: 1, blur: 3 },
          }),
        });
        label.anchor.set(0.5);
        label.x = cPos.sx;
        label.y = cPos.sy - 26;
        districtOverlayContainer.addChild(label);
      }
    }

    if (map.leylines) {
      for (const ley of map.leylines) {
        const minX = Math.max(0, ley.center.x - ley.radius);
        const maxX = Math.min(map.width - 1, ley.center.x + ley.radius);
        const minY = Math.max(0, ley.center.y - ley.radius);
        const maxY = Math.min(map.height - 1, ley.center.y + ley.radius);
        for (let ly = minY; ly <= maxY; ly++) {
          for (let lx = minX; lx <= maxX; lx++) {
            const { sx, sy } = isoToScreen(lx, ly, 0);
            g.poly(drawDiamondPoints(sx, sy))
              .fill({ color: 0x06b6d4, alpha: 0.16 })
              .stroke({ color: 0x22d3ee, width: 1, alpha: 0.5 });
          }
        }
        const cPos = isoToScreen(ley.center.x, ley.center.y, 0);
        const badge = new Text({
          text: `✦ ${ley.name} (+${ley.masterManaPerTurn}M / +${ley.servantManaPerTurn}S)`,
          style: new TextStyle({
            fontSize: 10,
            fontWeight: "bold",
            fill: "#67e8f9",
            fontFamily: "monospace",
            dropShadow: { color: "#000000", alpha: 0.9, distance: 1, blur: 2 },
          }),
        });
        badge.anchor.set(0.5);
        badge.x = cPos.sx;
        badge.y = cPos.sy - 14;
        districtOverlayContainer.addChild(badge);
      }
    }

    for (const b of map.buildings) {
      if (!b.isEmptyForBase && !b.isLockedPreset) continue;
      const center = isoToScreen(b.x + Math.floor(b.width / 2), b.y + Math.floor(b.height / 2), 2);
      const tag = new Text({
        text: b.isLockedPreset ? "LOCKED PRESET" : "BASE ELIGIBLE",
        style: new TextStyle({
          fontSize: 9,
          fontWeight: "bold",
          fill: b.isLockedPreset ? "#f87171" : "#34d399",
          fontFamily: "monospace",
          dropShadow: { color: "#000000", alpha: 0.9, distance: 1, blur: 2 },
        }),
      });
      tag.anchor.set(0.5);
      tag.x = center.sx;
      tag.y = center.sy + 14;
      districtOverlayContainer.addChild(tag);
    }
  }, [map, showDistrictOverlay, showTransitRoutes, showShopTrafficOverlay]);

  // Draw WEGO reachable tiles, ZoC borders, C4 traps, combat targeting range, and planned paths
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    const { movementGraphics } = cache;
    movementGraphics.clear();

    if (!wegoActive && daytimeAlerts.length === 0) return;

    // Global Daytime Combat Breach Pings (visible regardless of layer or LOS)
    for (const alert of daytimeAlerts) {
      const { sx, sy } = isoToScreen(alert.pos.x, alert.pos.y, alert.pos.z);
      const cy = sy + TILE_H / 2;
      movementGraphics
        .circle(sx, cy, 22)
        .stroke({ color: 0xf43f5e, width: 2.2, alpha: 0.85 });
      movementGraphics
        .circle(sx, cy, 13)
        .fill({ color: 0xef4444, alpha: 0.25 })
        .stroke({ color: 0xfb7185, width: 1.6, alpha: 0.95 });
    }

    if (!wegoActive) return;

    const origin =
      activeControlActor === "SWARM" && ownSpySwarm
        ? ownSpySwarm.pos
        : activeControlActor === "SERVANT" && ownServant
          ? ownServant.pos
          : activeUnit.pos;

    // 0) Zone of Control (enemy Servant 3x3 ring) + Visible Traps
    for (const zt of zocTiles) {
      if (zt.z !== origin.z) continue;
      const { sx, sy } = isoToScreen(zt.x, zt.y, zt.z);
      movementGraphics
        .poly(drawDiamondPoints(sx, sy))
        .fill({ color: 0xe11d48, alpha: 0.14 })
        .stroke({ color: 0xf43f5e, width: 1.5, alpha: 0.72 });
    }

    for (const trap of visibleTraps) {
      if (trap.pos.z !== origin.z) continue;
      const { sx, sy } = isoToScreen(trap.pos.x, trap.pos.y, trap.pos.z);
      movementGraphics
        .poly(drawDiamondPoints(sx, sy))
        .fill({ color: 0xf59e0b, alpha: 0.22 })
        .stroke({ color: trap.isOwn ? 0xfacc15 : 0xf97316, width: 2, alpha: 0.9 });
      movementGraphics
        .circle(sx, sy + TILE_H / 2, 4)
        .fill({ color: 0xfef08a, alpha: 0.95 });
    }

    // Smoke Grenade Clouds (3x3 opaque obscuring cloud)
    for (const sc of smokeClouds) {
      if (sc.center.z !== origin.z) continue;
      for (let dy = -sc.radius; dy <= sc.radius; dy++) {
        for (let dx = -sc.radius; dx <= sc.radius; dx++) {
          const tx = sc.center.x + dx;
          const ty = sc.center.y + dy;
          if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
          const { sx, sy } = isoToScreen(tx, ty, sc.center.z);
          movementGraphics
            .poly(drawDiamondPoints(sx, sy))
            .fill({ color: 0x94a3b8, alpha: 0.62 })
            .stroke({ color: 0xcbd5e1, width: 1.5, alpha: 0.78 });
        }
      }
    }

    // Scorched Ground Burn Zones (3x3 Jewel Burst Fire hazard)
    for (const sz of scorchedZones) {
      if (sz.center.z !== origin.z) continue;
      for (let dy = -sz.radius; dy <= sz.radius; dy++) {
        for (let dx = -sz.radius; dx <= sz.radius; dx++) {
          const tx = sz.center.x + dx;
          const ty = sz.center.y + dy;
          if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
          const { sx, sy } = isoToScreen(tx, ty, sz.center.z);
          movementGraphics
            .poly(drawDiamondPoints(sx, sy))
            .fill({ color: 0xf97316, alpha: 0.36 })
            .stroke({ color: 0xef4444, width: 1.6, alpha: 0.85 });
        }
      }
    }

    // Own Mercury Sensor Orbs (hidden silver spheres + radius 3 detection tiles)
    for (const ms of ownMercurySensors) {
      if (ms.pos.z !== origin.z) continue;
      for (let dy = -ms.radius; dy <= ms.radius; dy++) {
        for (let dx = -ms.radius; dx <= ms.radius; dx++) {
          if (Math.hypot(dx, dy) > ms.radius + 0.5) continue;
          const tx = ms.pos.x + dx;
          const ty = ms.pos.y + dy;
          if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
          const { sx, sy } = isoToScreen(tx, ty, ms.pos.z);
          movementGraphics
            .poly(drawDiamondPoints(sx, sy))
            .fill({ color: 0x06b6d4, alpha: 0.14 })
            .stroke({ color: 0x22d3ee, width: 0.9, alpha: 0.45 });
        }
      }
      const { sx, sy } = isoToScreen(ms.pos.x, ms.pos.y, ms.pos.z);
      movementGraphics
        .circle(sx, sy + TILE_H / 2 - 4, 5.5)
        .fill({ color: 0x67e8f9, alpha: 0.95 })
        .stroke({ color: 0xffffff, width: 1.5 });
    }

    // Insect Plague Zones (3x3 toxic swarm DoT hazard)
    for (const iz of insectPlagueZones) {
      if (iz.center.z !== origin.z) continue;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = iz.center.x + dx;
          const ty = iz.center.y + dy;
          if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
          const { sx, sy } = isoToScreen(tx, ty, iz.center.z);
          movementGraphics
            .poly(drawDiamondPoints(sx, sy))
            .fill({ color: 0x22c55e, alpha: 0.28 })
            .stroke({ color: 0xa855f7, width: 1.4, alpha: 0.85 });
        }
      }
    }

    // Own Invisible Spy Swarm (emerald familiar + radius 3 vision halo + patrol path)
    if (ownSpySwarm && ownSpySwarm.turnsRemaining > 0 && ownSpySwarm.pos.z === origin.z) {
      for (let dy = -ownSpySwarm.visionRadius; dy <= ownSpySwarm.visionRadius; dy++) {
        for (let dx = -ownSpySwarm.visionRadius; dx <= ownSpySwarm.visionRadius; dx++) {
          if (Math.hypot(dx, dy) > ownSpySwarm.visionRadius + 0.25) continue;
          const tx = ownSpySwarm.pos.x + dx;
          const ty = ownSpySwarm.pos.y + dy;
          if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
          const { sx, sy } = isoToScreen(tx, ty, ownSpySwarm.pos.z);
          movementGraphics
            .poly(drawDiamondPoints(sx, sy))
            .fill({ color: 0x10b981, alpha: 0.14 })
            .stroke({ color: 0x4ade80, width: 0.9, alpha: 0.5 });
        }
      }
      if (ownSpySwarm.pendingPath.length > 0) {
        const pts = [ownSpySwarm.pos, ...ownSpySwarm.pendingPath];
        for (let i = 1; i < pts.length; i++) {
          const a = isoToScreen(pts[i - 1].x, pts[i - 1].y, pts[i - 1].z);
          const b = isoToScreen(pts[i].x, pts[i].y, pts[i].z);
          movementGraphics
            .moveTo(a.sx, a.sy + TILE_H / 2)
            .lineTo(b.sx, b.sy + TILE_H / 2)
            .stroke({ color: 0x4ade80, width: 2.2, alpha: 0.9 });
        }
      }
      const { sx, sy } = isoToScreen(ownSpySwarm.pos.x, ownSpySwarm.pos.y, ownSpySwarm.pos.z);
      movementGraphics
        .circle(sx, sy + TILE_H / 2 - 5, 5.5)
        .fill({ color: 0x4ade80, alpha: 0.95 })
        .stroke({ color: 0xfef08a, width: 1.5 });
    }

    // Ground Loot Drops (defeated Masters' gear & consumables)
    for (const drop of visibleGroundDrops) {
      if (drop.pos.z !== origin.z) continue;
      const { sx, sy } = isoToScreen(drop.pos.x, drop.pos.y, drop.pos.z);
      movementGraphics
        .poly(drawDiamondPoints(sx, sy))
        .fill({ color: 0xfacc15, alpha: 0.28 })
        .stroke({ color: 0xfef08a, width: 2.2, alpha: 0.95 });
      movementGraphics
        .rect(sx - 5, sy + TILE_H / 2 - 5, 10, 10)
        .fill({ color: 0xf59e0b, alpha: 0.95 })
        .stroke({ color: 0xffffff, width: 1.2 });
    }

    // Search Footprints (Nighttime LOS colored directional tracks per player)
    if (visibleFootprints.length > 0) {
      const fpByTile = new Map<string, VisibleFootprintMark[]>();
      for (const fp of visibleFootprints) {
        if (fp.pos.z !== origin.z) continue;
        const k = tileKey(fp.pos.x, fp.pos.y, fp.pos.z);
        const list = fpByTile.get(k) ?? [];
        list.push(fp);
        fpByTile.set(k, list);
      }
      for (const list of fpByTile.values()) {
        for (let idx = 0; idx < list.length; idx++) {
          const fp = list[idx];
          const basePt = isoToScreen(fp.pos.x, fp.pos.y, fp.pos.z);
          const angleSlot = list.length > 1 ? (idx * Math.PI * 2) / list.length : 0;
          const slotRad = list.length > 1 ? 8.5 : 0;
          const cx = basePt.sx + Math.cos(angleSlot) * slotRad;
          const cy = basePt.sy + TILE_H / 2 + Math.sin(angleSlot) * (slotRad * 0.55);
          const isoVec = {
            x: (fp.dirX - fp.dirY) * 0.5,
            y: (fp.dirX + fp.dirY) * 0.25,
          };
          const vecLen = Math.hypot(isoVec.x, isoVec.y) || 1;
          const vx = (isoVec.x / vecLen) * 5.2;
          const vy = (isoVec.y / vecLen) * 5.2;
          const px = (-vy / 5.2) * 2.2;
          const py = (vx / 5.2) * 2.2;
          const colNum = Number.parseInt(fp.colorHex.replace("#", ""), 16) || 0x38bdf8;
          // Left & right boot prints staggered slightly + forward direction tick
          movementGraphics
            .circle(cx - px - vx * 0.3, cy - py - vy * 0.3, 2.3)
            .fill({ color: colNum, alpha: 0.95 })
            .stroke({ color: 0x05080f, width: 0.9 });
          movementGraphics
            .circle(cx + px + vx * 0.25, cy + py + vy * 0.25, 2.3)
            .fill({ color: colNum, alpha: 0.95 })
            .stroke({ color: 0x05080f, width: 0.9 });
          movementGraphics
            .moveTo(cx, cy)
            .lineTo(cx + vx * 1.4, cy + vy * 1.4)
            .stroke({ color: colNum, width: 1.8, alpha: 0.95 });
        }
      }
    }

    // 0.25) Bounded Fields (Own + Revealed >= 70%) — 10-tile Influence Zone & Door Seals
    for (const bf of visibleBoundedFields) {
      const b = map.buildings.find((bld) => bld.id === bf.buildingId);
      if (!b) continue;
      const accent = bf.isOwn ? 0x22d3ee : bf.breachedBySelf ? 0xfacc15 : 0xc084fc;
      if (origin.z === 0) {
        const minX = Math.max(0, b.x - bf.auraRadius);
        const maxX = Math.min(map.width - 1, b.x + b.width - 1 + bf.auraRadius);
        const minY = Math.max(0, b.y - bf.auraRadius);
        const maxY = Math.min(map.height - 1, b.y + b.height - 1 + bf.auraRadius);
        for (let y = minY; y <= maxY; y++) {
          for (let x = minX; x <= maxX; x++) {
            if (!isPosWithinBoundedAura(b, { x, y }, bf.auraRadius)) continue;
            const onEdge =
              !isPosWithinBoundedAura(b, { x: x + 1, y }, bf.auraRadius) ||
              !isPosWithinBoundedAura(b, { x: x - 1, y }, bf.auraRadius) ||
              !isPosWithinBoundedAura(b, { x, y: y + 1 }, bf.auraRadius) ||
              !isPosWithinBoundedAura(b, { x, y: y - 1 }, bf.auraRadius);
            if (!onEdge) continue;
            const { sx, sy } = isoToScreen(x, y, 0);
            movementGraphics
              .poly(drawDiamondPoints(sx, sy))
              .stroke({ color: accent, width: 1.4, alpha: 0.5 });
          }
        }
        for (const d of b.doors) {
          const { sx, sy } = isoToScreen(d.x, d.y, 0);
          movementGraphics
            .poly(drawDiamondPoints(sx, sy))
            .fill({ color: accent, alpha: 0.28 })
            .stroke({ color: accent, width: 2.2, alpha: 0.95 });
        }
      }
    }

    if (showBoundedScanRadius) {
      const r = INSPECT_BOUNDED_SCAN_RADIUS;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.hypot(dx, dy) > r + 0.3) continue;
          const sxTile = activeUnit.pos.x + dx;
          const syTile = activeUnit.pos.y + dy;
          if (sxTile < 0 || syTile < 0 || sxTile >= map.width || syTile >= map.height) continue;
          const { sx, sy } = isoToScreen(sxTile, syTile, activeUnit.pos.z);
          movementGraphics
            .poly(drawDiamondPoints(sx, sy))
            .stroke({ color: 0x38bdf8, width: 1.2, alpha: 0.45 });
        }
      }
    }

    // 0.5) Combat targeting range overlay OR normal movement range overlay
    if (targetingPreview) {
      const tOrigin = targetingPreview.actorPos;
      if (targetingPreview.isSelfClick) {
        const { sx, sy } = isoToScreen(tOrigin.x, tOrigin.y, tOrigin.z);
        movementGraphics
          .poly(drawDiamondPoints(sx, sy))
          .fill({ color: 0xfacc15, alpha: 0.3 })
          .stroke({ color: 0xfacc15, width: 2.5, alpha: 0.95 });
      } else {
        const isLeap = targetingPreview.targetLayer !== undefined;
        const allowDownward = !isLeap && targetingPreview.range > 2;
        const rMax = Math.ceil(targetingPreview.range + 1);
        const minX = Math.max(0, tOrigin.x - rMax);
        const maxX = Math.min(map.width - 1, tOrigin.x + rMax);
        const minY = Math.max(0, tOrigin.y - rMax);
        const maxY = Math.min(map.height - 1, tOrigin.y + rMax);
        const layersToDraw: HeightLayer[] = isLeap
          ? [targetingPreview.targetLayer!]
          : allowDownward
            ? ([0, 1, 2] as HeightLayer[]).filter((z) => canObserverSeeLayer(tOrigin.z, z))
            : [tOrigin.z];

        for (const z of layersToDraw) {
          for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
              const tile = getTileAt(map, x, y, z);
              if (tile === "EMPTY") continue;
              if (isLeap) {
                if (!isValidArtoriaLeapTarget(map, tOrigin, { x, y, z })) continue;
              } else {
                if (z !== tOrigin.z && !isTileWalkable(map, x, y, z)) continue;
                const dist = Math.hypot(x - tOrigin.x, y - tOrigin.y);
                if (dist > targetingPreview.range + 0.5) continue;
              }
              const { sx, sy } = isoToScreen(x, y, z);
              const isLower = !isLeap && z !== tOrigin.z;
              movementGraphics
                .poly(drawDiamondPoints(sx, sy))
                .fill({
                  color: isLeap ? 0x38bdf8 : 0xf43f5e,
                  alpha: isLeap ? 0.22 : isLower ? 0.1 : 0.16,
                })
                .stroke({
                  color: isLeap ? 0x67e8f9 : 0xfb7185,
                  width: isLower ? 1 : 1.35,
                  alpha: isLower ? 0.45 : 0.72,
                });
            }
          }
        }
      }
    } else if (reachableTiles) {
      // 1) Reachable range overlay on current height layer
      for (const [key, dist] of reachableTiles.entries()) {
        if (dist === 0) continue;
        const [xs, ys, zs] = key.split(",");
        const x = Number(xs);
        const y = Number(ys);
        const z = Number(zs) as HeightLayer;
        if (z !== origin.z) continue;

        const isSprintTile = dist > normalMoveLimit;
        const tileColor = isSprintTile ? 0xf59e0b : 0x14b8a6;
        const { sx, sy } = isoToScreen(x, y, z);

        movementGraphics
          .poly(drawDiamondPoints(sx, sy))
          .fill({ color: tileColor, alpha: 0.1 })
          .stroke({ color: tileColor, width: 1, alpha: 0.3 });
      }
    }

    // 2) Committed Master planned path (gold) & Servant planned path (cyan)
    if (plannedPath.length > 0) {
      const mOrigin = activeUnit.pos;
      const startPt = isoToScreen(mOrigin.x, mOrigin.y, mOrigin.z);
      movementGraphics.moveTo(startPt.sx, startPt.sy + TILE_H / 2);

      for (const step of plannedPath) {
        const pt = isoToScreen(step.x, step.y, step.z);
        movementGraphics.lineTo(pt.sx, pt.sy + TILE_H / 2);
      }
      movementGraphics.stroke({ color: 0xfacc15, width: 3, alpha: 0.92 });

      for (let i = 0; i < plannedPath.length; i++) {
        const step = plannedPath[i];
        const pt = isoToScreen(step.x, step.y, step.z);
        if (i === plannedPath.length - 1) {
          movementGraphics
            .poly(drawDiamondPoints(pt.sx, pt.sy))
            .fill({ color: 0xfacc15, alpha: 0.25 })
            .stroke({ color: 0xfacc15, width: 2, alpha: 0.95 });
        } else {
          movementGraphics
            .circle(pt.sx, pt.sy + TILE_H / 2, 3)
            .fill({ color: 0xfacc15, alpha: 0.85 });
        }
      }
    } else if (plannedStairTarget) {
      const startPt = isoToScreen(activeUnit.pos.x, activeUnit.pos.y, activeUnit.pos.z);
      const endPt = isoToScreen(
        plannedStairTarget.x,
        plannedStairTarget.y,
        plannedStairTarget.z,
      );
      movementGraphics
        .moveTo(startPt.sx, startPt.sy + TILE_H / 2)
        .lineTo(endPt.sx, endPt.sy + TILE_H / 2)
        .stroke({ color: 0x34d399, width: 3, alpha: 0.9 });
      movementGraphics
        .poly(drawDiamondPoints(endPt.sx, endPt.sy))
        .fill({ color: 0x34d399, alpha: 0.28 })
        .stroke({ color: 0x34d399, width: 2, alpha: 0.95 });
    }

    if (servantPlannedPath.length > 0 && ownServant) {
      const sOrigin = ownServant.pos;
      const startPt = isoToScreen(sOrigin.x, sOrigin.y, sOrigin.z);
      movementGraphics.moveTo(startPt.sx, startPt.sy + TILE_H / 2);
      for (const step of servantPlannedPath) {
        const pt = isoToScreen(step.x, step.y, step.z);
        movementGraphics.lineTo(pt.sx, pt.sy + TILE_H / 2);
      }
      movementGraphics.stroke({ color: 0x22d3ee, width: 3, alpha: 0.9 });
      const last = servantPlannedPath[servantPlannedPath.length - 1];
      const endPt = isoToScreen(last.x, last.y, last.z);
      movementGraphics
        .poly(drawDiamondPoints(endPt.sx, endPt.sy))
        .fill({ color: 0x22d3ee, alpha: 0.22 })
        .stroke({ color: 0x22d3ee, width: 2, alpha: 0.95 });
    } else if (servantPlannedStairTarget && ownServant) {
      const startPt = isoToScreen(ownServant.pos.x, ownServant.pos.y, ownServant.pos.z);
      const endPt = isoToScreen(
        servantPlannedStairTarget.x,
        servantPlannedStairTarget.y,
        servantPlannedStairTarget.z,
      );
      movementGraphics
        .moveTo(startPt.sx, startPt.sy + TILE_H / 2)
        .lineTo(endPt.sx, endPt.sy + TILE_H / 2)
        .stroke({ color: 0x22d3ee, width: 3, alpha: 0.9 });
      movementGraphics
        .poly(drawDiamondPoints(endPt.sx, endPt.sy))
        .fill({ color: 0x22d3ee, alpha: 0.28 })
        .stroke({ color: 0x22d3ee, width: 2, alpha: 0.95 });
    }

    // 2.5) Persistent Queued Combat Skill Markers (Master = Amber/Rose, Servant = Cyan/Rose)
    const drawQueuedCombatMarker = (
      queued: QueuedCombatMarker | null,
      accentColor: number,
    ) => {
      if (!queued || !queued.action.targetTile) return;
      const tTile = queued.action.targetTile;
      const fromPt = isoToScreen(queued.actorPos.x, queued.actorPos.y, queued.actorPos.z);
      const toPt = isoToScreen(tTile.x, tTile.y, tTile.z);

      movementGraphics
        .moveTo(fromPt.sx, fromPt.sy + TILE_H / 2 - 14)
        .lineTo(toPt.sx, toPt.sy + TILE_H / 2)
        .stroke({ color: accentColor, width: 2.2, alpha: 0.85 });

      if (queued.spec.targetType === "LINE") {
        const beamTiles = getLineTilesInDirection(
          map,
          queued.actorPos,
          tTile,
          queued.range,
          queued.spec.lineWidth,
          queued.action.slot === "NP",
        );
        for (const bt of beamTiles) {
          const bPt = isoToScreen(bt.x, bt.y, bt.z);
          movementGraphics
            .poly(drawDiamondPoints(bPt.sx, bPt.sy))
            .fill({ color: 0xf43f5e, alpha: 0.3 })
            .stroke({ color: accentColor, width: 1.6, alpha: 0.95 });
        }
      } else if (queued.spec.aoeRadius > 0) {
        const r = queued.spec.aoeRadius;
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const ax = tTile.x + dx;
            const ay = tTile.y + dy;
            if (ax < 0 || ay < 0 || ax >= map.width || ay >= map.height) continue;
            const aPt = isoToScreen(ax, ay, tTile.z);
            movementGraphics
              .poly(drawDiamondPoints(aPt.sx, aPt.sy))
              .fill({ color: 0xf43f5e, alpha: 0.25 })
              .stroke({ color: accentColor, width: 1.4, alpha: 0.85 });
          }
        }
      }

      movementGraphics
        .poly(drawDiamondPoints(toPt.sx, toPt.sy))
        .fill({ color: 0xf43f5e, alpha: 0.36 })
        .stroke({ color: accentColor, width: 2.5, alpha: 1 });
      movementGraphics
        .circle(toPt.sx, toPt.sy + TILE_H / 2, 4.5)
        .fill({ color: accentColor, alpha: 1 });
    };

    drawQueuedCombatMarker(queuedMasterTarget, 0xfacc15);
    drawQueuedCombatMarker(queuedServantTarget, 0x38bdf8);

    // 3) Live hover path preview inside reachable budget
    if (!targetingPreview && hoverTile && reachableTiles) {
      const key = tileKey(hoverTile.x, hoverTile.y, origin.z);
      const dist = reachableTiles.get(key);
      if (dist !== undefined && dist > 0) {
        let maxSteps = 0;
        for (const d of reachableTiles.values()) {
          if (d > maxSteps) maxSteps = d;
        }
        const preview = findShortestPath(
          map,
          origin,
          { x: hoverTile.x, y: hoverTile.y, z: origin.z },
          maxSteps,
        );
        if (preview && preview.length > 0) {
          const previewColor = preview.length > normalMoveLimit ? 0xf59e0b : 0x38bdf8;
          const startPt = isoToScreen(origin.x, origin.y, origin.z);
          movementGraphics.moveTo(startPt.sx, startPt.sy + TILE_H / 2);
          for (const step of preview) {
            const pt = isoToScreen(step.x, step.y, step.z);
            movementGraphics.lineTo(pt.sx, pt.sy + TILE_H / 2);
          }
          movementGraphics.stroke({ color: previewColor, width: 2, alpha: 0.78 });
        }
      }
    }
  }, [
    wegoActive,
    map,
    activeUnit.pos,
    ownServant,
    activeControlActor,
    reachableTiles,
    normalMoveLimit,
    plannedPath,
    servantPlannedPath,
    plannedStairTarget,
    servantPlannedStairTarget,
    targetingPreview,
    queuedMasterTarget,
    queuedServantTarget,
    zocTiles,
    visibleTraps,
    visibleBoundedFields,
    sealedDoorTiles,
    showBoundedScanRadius,
    smokeClouds,
    scorchedZones,
    ownMercurySensors,
    ownSpySwarm,
    insectPlagueZones,
    visibleGroundDrops,
    visibleFootprints,
    daytimeAlerts,
    hoverTile,
  ]);

  // Day / Night visual tinting on PixiJS stage & canvas background (Subphase 1.5.2)
  useEffect(() => {
    const app = appRef.current;
    const cache = cacheRef.current;
    if (app) {
      app.renderer.background.color = dayPhase === "DAY" ? 0x162235 : 0x080b12;
    }
    if (cache) {
      cache.worldContainer.tint = dayPhase === "DAY" ? 0xffffff : 0xdbe7ff;
      cache.updateViewportCulling();
    }
  }, [dayPhase]);

  // Draw hover tile indicator (AoE/Line combat targeting + >= 50% enemy basic range)
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    const { hoverGraphics } = cache;
    hoverGraphics.clear();

    if (!targetingPreview && hoverRevealedUnit) {
      const rOrigin = hoverRevealedUnit.pos;
      const rTiles = hoverRevealedUnit.range;
      const rMax = Math.ceil(rTiles + 1);
      const minX = Math.max(0, rOrigin.x - rMax);
      const maxX = Math.min(map.width - 1, rOrigin.x + rMax);
      const minY = Math.max(0, rOrigin.y - rMax);
      const maxY = Math.min(map.height - 1, rOrigin.y + rMax);
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (getTileAt(map, x, y, rOrigin.z) === "EMPTY") continue;
          const dist = Math.hypot(x - rOrigin.x, y - rOrigin.y);
          if (dist > rTiles + 0.5) continue;
          const { sx, sy } = isoToScreen(x, y, rOrigin.z);
          hoverGraphics
            .poly(drawDiamondPoints(sx, sy))
            .fill({ color: 0xf43f5e, alpha: 0.14 })
            .stroke({ color: 0xf87171, width: 1.4, alpha: 0.72 });
        }
      }
    }

    if (!hoverTile) return;

    const { x, y } = hoverTile;
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) return;

    const hoverZ = hoverTile.z ?? targetingPreview?.targetLayer ?? interactionOrigin.z;

    if (targetingPreview) {
      const tOrigin = targetingPreview.actorPos;
      if (targetingPreview.isSelfClick) {
        const isSelf = x === tOrigin.x && y === tOrigin.y && hoverZ === tOrigin.z;
        const { sx, sy } = isoToScreen(x, y, tOrigin.z);
        hoverGraphics
          .poly(drawDiamondPoints(sx, sy))
          .fill({ color: isSelf ? 0x10b981 : 0xfacc15, alpha: 0.35 })
          .stroke({ color: isSelf ? 0x34d399 : 0xfef08a, width: 2.5, alpha: 0.95 });
        return;
      }

      const dist = Math.hypot(x - tOrigin.x, y - tOrigin.y);
      const validLayer =
        targetingPreview.targetLayer !== undefined
          ? isValidArtoriaLeapTarget(map, tOrigin, {
              x,
              y,
              z: targetingPreview.targetLayer,
            })
          : hoverZ === tOrigin.z ||
            (targetingPreview.range > 2 &&
              canObserverSeeLayer(tOrigin.z, hoverZ) &&
              isTileWalkable(map, x, y, hoverZ));
      const inRange =
        targetingPreview.targetLayer !== undefined
          ? validLayer
          : dist <= targetingPreview.range + 0.5 && validLayer;
      const baseColor = inRange ? 0xfacc15 : 0xef4444;

      if (inRange && targetingPreview.targetType === "LINE") {
        const beamTiles = getLineTilesInDirection(
          map,
          tOrigin,
          { x, y, z: hoverZ },
          targetingPreview.range,
          targetingPreview.lineWidth,
          targetingPreview.slot === "NP",
        );
        for (const bt of beamTiles) {
          const pt = isoToScreen(bt.x, bt.y, bt.z);
          hoverGraphics
            .poly(drawDiamondPoints(pt.sx, pt.sy))
            .fill({ color: 0xf43f5e, alpha: 0.3 })
            .stroke({ color: 0xfacc15, width: 1.6, alpha: 0.92 });
        }
      } else if (inRange && targetingPreview.aoeRadius > 0) {
        const r = targetingPreview.aoeRadius;
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const tx = x + dx;
            const ty = y + dy;
            if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
            const pt = isoToScreen(tx, ty, hoverZ);
            hoverGraphics
              .poly(drawDiamondPoints(pt.sx, pt.sy))
              .fill({ color: 0xf43f5e, alpha: 0.28 })
              .stroke({ color: 0xfacc15, width: 1.5, alpha: 0.9 });
          }
        }
      }

      const { sx, sy } = isoToScreen(x, y, hoverZ);
      hoverGraphics
        .poly(drawDiamondPoints(sx, sy))
        .fill({ color: baseColor, alpha: 0.34 })
        .stroke({ color: baseColor, width: 2.2, alpha: 0.95 });

      if (inRange && hoverTargetStandee) {
        const lockPt = isoToScreen(
          hoverTargetStandee.pos.x,
          hoverTargetStandee.pos.y,
          hoverTargetStandee.pos.z,
        );
        const lockColor = hoverTargetStandee.isServant ? 0x38bdf8 : 0xfacc15;
        hoverGraphics
          .ellipse(lockPt.sx, lockPt.sy + TILE_H / 2, 16, 8)
          .stroke({ color: lockColor, width: 2.5, alpha: 0.95 });
        hoverGraphics
          .circle(lockPt.sx, lockPt.sy + TILE_H / 2 - 22, 18)
          .stroke({ color: lockColor, width: 1.6, alpha: 0.75 });
      }
      return;
    }

    const walkable = isTileWalkable(map, x, y, hoverZ);
    const stair = getStairDestination(map, x, y, hoverZ);
    let color = stair ? 0xfacc15 : walkable ? 0x22c55e : 0xef4444;

    if (wegoActive && walkable) {
      const dist = reachableTiles?.get(tileKey(x, y, hoverZ));
      if (dist === undefined) {
        color = 0xef4444;
      } else if (dist > normalMoveLimit) {
        color = 0xf59e0b;
      } else {
        color = 0x38bdf8;
      }
    }

    const { sx, sy } = isoToScreen(x, y, hoverZ);

    hoverGraphics
      .poly(drawDiamondPoints(sx, sy))
      .fill({ color, alpha: 0.25 })
      .stroke({ color, width: 2, alpha: 0.9 });
  }, [
    hoverTile,
    hoverRevealedUnit,
    hoverTargetStandee,
    map,
    interactionOrigin.z,
    wegoActive,
    reachableTiles,
    normalMoveLimit,
    targetingPreview,
  ]);

  // Keyboard WASD / Arrow movement (bounded to active height layer; stairs require explicit [E] button)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement ||
        document.activeElement instanceof HTMLSelectElement
      ) {
        return;
      }

      let dx = 0;
      let dy = 0;
      if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") dy = -1;
      else if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") dy = 1;
      else if (e.key === "a" || e.key === "A" || e.key === "ArrowLeft") dx = -1;
      else if (e.key === "d" || e.key === "D" || e.key === "ArrowRight") dx = 1;
      else return;

      e.preventDefault();
      if (wegoActiveRef.current && onStepKeyRef.current) {
        onStepKeyRef.current(dx, dy);
        return;
      }

      const cur = activePosRef.current;
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!isTileWalkable(map, nx, ny, cur.z)) return;

      onMoveRef.current({ x: nx, y: ny, z: cur.z });
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [map]);

  // Mouse pan, zoom, hover, and bounded left-click movement
  const dragStateRef = useRef<{
    dragging: boolean;
    lastX: number;
    lastY: number;
  }>({ dragging: false, lastX: 0, lastY: 0 });

  const pointerToWorldPoint = (clientX: number, clientY: number) => {
    const host = hostRef.current;
    const cache = cacheRef.current;
    if (!host || !cache) return null;
    const rect = host.getBoundingClientRect();
    const scale = cache.worldContainer.scale.x;
    const worldX = (clientX - rect.left - cache.worldContainer.x) / scale;
    const worldY = (clientY - rect.top - cache.worldContainer.y) / scale;
    return { worldX, worldY };
  };

  const pickVisibleTargetTile = (
    worldX: number,
    worldY: number,
    actorZ: HeightLayer,
    allowDownward: boolean,
  ): GridCoord | null => {
    if (allowDownward && actorZ > 0) {
      for (let z = actorZ; z >= 0; z--) {
        const candidate = screenToIso(worldX, worldY, z as HeightLayer);
        if (
          candidate.x >= 0 &&
          candidate.y >= 0 &&
          candidate.x < map.width &&
          candidate.y < map.height &&
          isTileWalkable(map, candidate.x, candidate.y, z as HeightLayer)
        ) {
          return { x: candidate.x, y: candidate.y, z: z as HeightLayer };
        }
      }
    }
    const fallback = screenToIso(worldX, worldY, actorZ);
    if (fallback.x < 0 || fallback.y < 0 || fallback.x >= map.width || fallback.y >= map.height) {
      return null;
    }
    return { x: fallback.x, y: fallback.y, z: actorZ };
  };

  const hitTestStandeeAtWorldPoint = (
    worldX: number,
    worldY: number,
    options?: {
      excludeSelf?: boolean;
      rangeOrigin?: GridCoord;
      maxRange?: number;
    },
  ) => {
    type HitCandidate = {
      kind: "SELF_MASTER" | "SELF_SERVANT" | "ENEMY_SERVANT" | "CIVILIAN";
      pos: GridCoord;
      entityId: string | null;
      revealedBasicRange?: number;
      halfW: number;
      topOff: number;
      botOff: number;
      depth: number;
    };
    const candidates: HitCandidate[] = [];

    if (!options?.excludeSelf) {
      const selfM = activePosRef.current;
      candidates.push({
        kind: "SELF_MASTER",
        pos: selfM,
        entityId: null,
        halfW: 12,
        topOff: 44,
        botOff: 7,
        depth: selfM.z * 1000 + selfM.x + selfM.y,
      });

      const selfS = ownServantRef.current;
      if (selfS) {
        candidates.push({
          kind: "SELF_SERVANT",
          pos: selfS.pos,
          entityId: null,
          halfW: 13,
          topOff: 48,
          botOff: 7,
          depth: selfS.pos.z * 1000 + selfS.pos.x + selfS.pos.y,
        });
      }
    }

    for (const srv of visibleServantsRef.current) {
      candidates.push({
        kind: "ENEMY_SERVANT",
        pos: srv.pos,
        entityId: srv.publicServantId,
        revealedBasicRange: srv.revealedBasicRange,
        halfW: options?.excludeSelf ? 16 : 13,
        topOff: options?.excludeSelf ? 50 : 48,
        botOff: options?.excludeSelf ? 10 : 7,
        depth: srv.pos.z * 1000 + srv.pos.x + srv.pos.y,
      });
    }

    for (const civ of visibleCiviliansRef.current) {
      candidates.push({
        kind: "CIVILIAN",
        pos: civ.pos,
        entityId: civ.publicEntityId,
        revealedBasicRange: civ.revealedBasicRange,
        halfW: options?.excludeSelf ? 15 : 11,
        topOff: options?.excludeSelf ? 46 : 44,
        botOff: options?.excludeSelf ? 9 : 6,
        depth: civ.pos.z * 1000 + civ.pos.x + civ.pos.y,
      });
    }

    const matches: Array<{ c: HitCandidate; score: number }> = [];
    for (const c of candidates) {
      const { sx, sy } = isoToScreen(c.pos.x, c.pos.y, c.pos.z);
      const footY = sy + TILE_H / 2;
      if (
        worldX >= sx - c.halfW &&
        worldX <= sx + c.halfW &&
        worldY >= footY - c.topOff &&
        worldY <= footY + c.botOff
      ) {
        const visualDist = Math.hypot(worldX - sx, worldY - (footY - 20));
        const inRange =
          options?.rangeOrigin && options.maxRange !== undefined
            ? Math.hypot(c.pos.x - options.rangeOrigin.x, c.pos.y - options.rangeOrigin.y) <=
              options.maxRange + 0.5
            : true;
        const kindBias = c.kind === "ENEMY_SERVANT" ? -3 : 0;
        const rangePenalty = inRange ? 0 : 1000;
        matches.push({ c, score: rangePenalty + visualDist + kindBias });
      }
    }

    if (matches.length === 0) return null;
    matches.sort((a, b) => a.score - b.score || b.c.depth - a.c.depth);
    return matches[0].c;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2 || e.button === 1 || e.altKey) {
      dragStateRef.current = {
        dragging: true,
        lastX: e.clientX,
        lastY: e.clientY,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (e.button === 0) {
      const worldPt = pointerToWorldPoint(e.clientX, e.clientY);
      if (!worldPt) return;

      const tPreview = targetingPreviewRef.current;
      if (tPreview && onCombatTargetClickRef.current) {
        if (tPreview.isSelfClick) {
          const hit = hitTestStandeeAtWorldPoint(worldPt.worldX, worldPt.worldY);
          const expectedKind = tPreview.actor === "SERVANT" ? "SELF_SERVANT" : "SELF_MASTER";
          const tile = screenToIso(worldPt.worldX, worldPt.worldY, tPreview.actorPos.z);
          if (
            hit?.kind === expectedKind ||
            (tile.x === tPreview.actorPos.x && tile.y === tPreview.actorPos.y)
          ) {
            onCombatTargetClickRef.current(tPreview.actorPos, null);
          } else {
            onCombatTargetClickRef.current({ x: tile.x, y: tile.y, z: tPreview.actorPos.z }, null);
          }
          return;
        }

        if (tPreview.targetLayer !== undefined) {
          const leapTile = screenToIso(worldPt.worldX, worldPt.worldY, tPreview.targetLayer);
          if (
            leapTile.x < 0 ||
            leapTile.y < 0 ||
            leapTile.x >= map.width ||
            leapTile.y >= map.height
          ) {
            return;
          }
          onCombatTargetClickRef.current(
            { x: leapTile.x, y: leapTile.y, z: tPreview.targetLayer },
            null,
          );
          return;
        }

        const hit = hitTestStandeeAtWorldPoint(worldPt.worldX, worldPt.worldY, {
          excludeSelf: true,
          rangeOrigin: tPreview.actorPos,
          maxRange: tPreview.range,
        });
        if (hit && hit.kind !== "SELF_MASTER" && hit.kind !== "SELF_SERVANT") {
          onCombatTargetClickRef.current(hit.pos, hit.entityId);
          return;
        }

        const tile = pickVisibleTargetTile(
          worldPt.worldX,
          worldPt.worldY,
          tPreview.actorPos.z,
          tPreview.range > 2,
        );
        if (!tile) return;
        onCombatTargetClickRef.current(tile, null);
        return;
      }

      if (wegoActiveRef.current && onSelectControlActorRef.current) {
        const hit = hitTestStandeeAtWorldPoint(worldPt.worldX, worldPt.worldY);
        if (
          activeControlActorRef.current === "SWARM" &&
          hit?.kind === "CIVILIAN" &&
          onPlanClickRef.current
        ) {
          onPlanClickRef.current(hit.pos, hit.entityId);
          return;
        }
        if (ownServantRef.current) {
          if (hit?.kind === "SELF_SERVANT" && activeControlActorRef.current !== "SERVANT") {
            onSelectControlActorRef.current("SERVANT");
            return;
          }
          if (hit?.kind === "SELF_MASTER" && activeControlActorRef.current !== "MASTER") {
            onSelectControlActorRef.current("MASTER");
            return;
          }
        }
      }

      const z = interactionPosRef.current.z;
      const tile = screenToIso(worldPt.worldX, worldPt.worldY, z);
      if (tile.x < 0 || tile.y < 0 || tile.x >= map.width || tile.y >= map.height) return;
      if (!isTileWalkable(map, tile.x, tile.y, z)) return;

      if (wegoActiveRef.current && onPlanClickRef.current) {
        onPlanClickRef.current({ x: tile.x, y: tile.y, z });
        return;
      }

      onMoveRef.current({ x: tile.x, y: tile.y, z });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const cache = cacheRef.current;
    if (drag.dragging && cache) {
      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      cache.worldContainer.x += dx;
      cache.worldContainer.y += dy;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      cache.updateViewportCulling();
      return;
    }

    const worldPt = pointerToWorldPoint(e.clientX, e.clientY);
    if (!worldPt) {
      setHoverTile(null);
      setHoverRevealedUnit(null);
      setHoverTargetStandee(null);
      return;
    }

    const tPreview = targetingPreviewRef.current;
    const hit = hitTestStandeeAtWorldPoint(
      worldPt.worldX,
      worldPt.worldY,
      tPreview && !tPreview.isSelfClick
        ? {
            excludeSelf: true,
            rangeOrigin: tPreview.actorPos,
            maxRange: tPreview.range,
          }
        : undefined,
    );
    if (
      hit &&
      (hit.kind === "ENEMY_SERVANT" || hit.kind === "CIVILIAN") &&
      hit.revealedBasicRange !== undefined
    ) {
      setHoverRevealedUnit({ pos: hit.pos, range: hit.revealedBasicRange });
    } else {
      setHoverRevealedUnit(null);
    }

    if (
      tPreview &&
      !tPreview.isSelfClick &&
      hit &&
      (hit.kind === "ENEMY_SERVANT" || hit.kind === "CIVILIAN")
    ) {
      setHoverTargetStandee({
        pos: hit.pos,
        isServant: hit.kind === "ENEMY_SERVANT",
      });
    } else {
      setHoverTargetStandee(null);
    }

    if (tPreview?.isSelfClick) {
      const expectedKind = tPreview.actor === "SERVANT" ? "SELF_SERVANT" : "SELF_MASTER";
      if (hit?.kind === expectedKind) {
        setHoverTile({ x: hit.pos.x, y: hit.pos.y, z: hit.pos.z });
        return;
      }
    }
    if (
      tPreview &&
      tPreview.targetLayer === undefined &&
      hit &&
      (hit.kind === "ENEMY_SERVANT" || hit.kind === "CIVILIAN")
    ) {
      setHoverTile({ x: hit.pos.x, y: hit.pos.y, z: hit.pos.z });
      return;
    }

    if (tPreview && tPreview.targetLayer === undefined && !tPreview.isSelfClick) {
      const picked = pickVisibleTargetTile(
        worldPt.worldX,
        worldPt.worldY,
        tPreview.actorPos.z,
        tPreview.range > 2,
      );
      setHoverTile(picked);
      return;
    }

    const hoverZ = tPreview?.targetLayer ?? interactionPosRef.current.z;
    const tile = screenToIso(worldPt.worldX, worldPt.worldY, hoverZ);
    setHoverTile({ x: tile.x, y: tile.y, z: hoverZ });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current.dragging) {
      dragStateRef.current.dragging = false;
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const cache = cacheRef.current;
    const host = hostRef.current;
    if (!cache || !host) return;

    const rect = host.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const oldScale = cache.worldContainer.scale.x;
    const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
    const newScale = Math.max(0.45, Math.min(2.0, oldScale * zoomFactor));

    const worldX = (mouseX - cache.worldContainer.x) / oldScale;
    const worldY = (mouseY - cache.worldContainer.y) / oldScale;

    cache.worldContainer.scale.set(newScale);
    cache.worldContainer.x = mouseX - worldX * newScale;
    cache.worldContainer.y = mouseY - worldY * newScale;
    cache.updateViewportCulling();
  };

  return (
    <div
      ref={hostRef}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => {
        setHoverTile(null);
        setHoverRevealedUnit(null);
        setHoverTargetStandee(null);
      }}
      onWheel={handleWheel}
      className="relative h-full w-full cursor-crosshair overflow-hidden select-none bg-[#090c12]"
    />
  );
}
