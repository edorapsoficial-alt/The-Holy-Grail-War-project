import mastersJson from "./data/masters/fate_zero.json";
import servantsJson from "./data/servants/fate_zero.json";
import type { MasterDefinition, ServantDefinition } from "./types/characters.js";

export * from "./types/characters.js";
export * from "./types/map.js";
export * from "./types/protocol.js";
export * from "./engine/formulas.js";
export * from "./engine/visibility.js";
export * from "./engine/turnResolver.js";
export * from "./engine/npcSim.js";
export * from "./engine/fogOfKnowledge.js";
export * from "./engine/proximityChat.js";
export * from "./engine/effectRunner.js";
export * from "./engine/boundedFields.js";
export * from "./engine/sleepAndSeals.js";
export * from "./engine/economyShops.js";
export * from "./tooltip/semanticParser.js";
export * from "./data/civilians.js";
export * from "./data/maps/mvpSector.js";
export * from "./data/maps/cityMap.js";

export const FATE_ZERO_MASTERS: MasterDefinition[] = mastersJson as MasterDefinition[];
export const FATE_ZERO_SERVANTS: ServantDefinition[] = servantsJson as ServantDefinition[];
