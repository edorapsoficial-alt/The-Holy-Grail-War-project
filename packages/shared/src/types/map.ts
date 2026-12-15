export type HeightLayer = -1 | 0 | 1 | 2;

export type TileKind =
  | "EMPTY"
  | "STREET"
  | "SIDEWALK"
  | "PARK"
  | "WATER"
  | "BRIDGE"
  | "FLOOR_INTERIOR"
  | "BALCONY"
  | "ROOF"
  | "SUBWAY_PLATFORM"
  | "RAIL_TRACK"
  | "STAIRS_UP"
  | "STAIRS_DOWN"
  | "DOOR"
  | "WALL";

export type BuildingCategory =
  | "SHOP"
  | "HOTEL"
  | "SCHOOL"
  | "BASE_EMPTY"
  | "RESIDENTIAL"
  | "OFFICE"
  | "WAREHOUSE"
  | "LOCKED";

export type BuildingFacadeStyle =
  | "BRICK"
  | "CONCRETE"
  | "COMMERCIAL_TILE"
  | "TIMBER"
  | "INDUSTRIAL";

export type MapPropKind =
  // Street, Plaza & Rooftop props
  | "LAMP_POST"
  | "TRASH_CAN"
  | "BENCH"
  | "TREE"
  | "HYDRANT"
  | "VENDING_MACHINE"
  | "NEWS_STAND"
  | "BOLLARD"
  | "SHIPPING_CRATE"
  | "GRAVESTONE"
  | "TORII_GATE"
  | "LIGHTHOUSE_BEACON"
  | "AC_UNIT"
  // Public Transit props
  | "SUBWAY_ENTRANCE"
  | "BUS_STOP"
  | "FERRY_PIER_SIGN"
  | "TICKET_GATE"
  // Interior furniture
  | "TABLE"
  | "CHAIR"
  | "COUNTER"
  | "BAR_STOOL"
  | "BED"
  | "BOOKSHELF"
  | "SOFA"
  | "DISPLAY_CASE"
  | "PEW"
  | "ALTAR"
  | "WORKBENCH"
  | "FLOWER_STAND"
  | "DESK"
  | "CRATE_STACK"
  // Rich interior & rooftop props
  | "MANNEQUIN"
  | "CLOTHING_RACK"
  | "FOUNTAIN"
  | "KIOSK"
  | "PLANTER_BOX"
  | "ARCADE_CABINET"
  | "ESCALATOR"
  | "ESPRESSO_MACHINE"
  | "PHARMACY_SHELF"
  | "MEDICAL_BED"
  | "WEAPON_RACK"
  | "RECEPTION_DESK"
  | "CHALKBOARD"
  | "PALLET_FORKLIFT"
  | "ROOF_WATER_TANK"
  // Expanded outdoor landmarks, construction & street-level lighting
  | "CONSTRUCTION_SCAFFOLD"
  | "CONSTRUCTION_BARRIER"
  | "MINI_CRANE"
  | "STONE_LANTERN"
  | "WOODEN_GAZEBO"
  | "POND_BRIDGE"
  | "OUTDOOR_CAFE_TABLE"
  | "NEON_STREET_SIGN"
  | "NEON_ARCH_SIGN"
  | "PAPER_LANTERN_POST"
  | "FLOODLIGHT_TOWER"
  | "CARGO_CONTAINER"
  | "STREET_STALL"
  | "BIKE_RACK";

export interface MapProp {
  id: string;
  kind: MapPropKind;
  x: number;
  y: number;
  z: HeightLayer;
  blocksMovement: boolean;
  buildingId?: string;
  label?: string;
}

export interface GridCoord {
  x: number;
  y: number;
  z: HeightLayer;
}

export interface StairLink {
  from: GridCoord;
  to: GridCoord;
  label: string;
}

export interface BuildingDefinition {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hasSecondFloor: boolean;
  hasRooftop: boolean;
  isEmptyForBase: boolean;
  doors: Array<{ x: number; y: number }>;
  roofColor: number;
  wallColor: number;
  sectorId?: number;
  category?: BuildingCategory;
  shopType?: string;
  isLockedPreset?: boolean;
  presetSlot?: number;
  visualHeightOffset?: number;
  facadeStyle?: BuildingFacadeStyle;
}

export interface SectorDefinition {
  id: number;
  name: string;
  shopName: string;
  npcTraffic: "HIGH" | "LOW" | "ZERO";
  bounds: { x: number; y: number; width: number; height: number };
  centerPoint: GridCoord;
  accentColor: number;
  presetCode: "A" | "B" | "C";
  hexCenter?: { x: number; y: number };
  hexRadius?: number;
  hexVertices?: Array<{ x: number; y: number }>;
}

export interface LeylineDefinition {
  id: string;
  name: string;
  sectorId: number;
  center: GridCoord;
  radius: number;
  masterManaPerTurn: number;
  servantManaPerTurn: number;
}

export interface NewspaperStandDefinition {
  id: string;
  sectorId: number;
  pos: GridCoord;
}

export type TransitMode = "SUBWAY" | "BUS" | "FERRY";

export interface TransitStationDefinition {
  id: string;
  name: string;
  mode: TransitMode;
  sectorId: number;
  pos: GridCoord;
  surfaceEntrancePos?: GridCoord;
  connectedStationIds: string[];
}

export interface TransitRouteDefinition {
  id: string;
  name: string;
  mode: TransitMode;
  color: number;
  colorHex: string;
  isLoop: boolean;
  stationIds: string[];
}

export interface SectorMapData {
  width: number;
  height: number;
  name: string;
  layers: [TileKind[][], TileKind[][], TileKind[][]];
  undergroundLayer?: TileKind[][];
  buildings: BuildingDefinition[];
  stairs: StairLink[];
  spawnPoint: GridCoord;
  presetSeed?: string;
  sectors?: SectorDefinition[];
  leylines?: LeylineDefinition[];
  newspaperStands?: NewspaperStandDefinition[];
  props?: MapProp[];
  transitStations?: TransitStationDefinition[];
  transitRoutes?: TransitRouteDefinition[];
}
