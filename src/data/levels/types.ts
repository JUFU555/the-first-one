import type { Legend } from "../../engine/tilemap";

export interface SpawnEntry {
  /** marker char in the grid ('1'-'9') */
  at: string;
  /** entity spec, e.g. "bloop", "npc_byte", "coin:w1-02-c1", "checkpoint:cp1" */
  entity: string;
}

export interface ExitDef {
  edge: "left" | "right";
  to: string;
  /** marker char in the target room where the player appears */
  enterAt: string;
}

export interface GateDef {
  /** grid char whose cells are solid based on a flag */
  char: string;
  flag: string;
  /** default: solid while flag NOT set (a locked door). true: solid WHILE set (boss lock-in). */
  solidWhenSet?: boolean;
  /** tile sprite to show while solid */
  sprite: string;
}

export interface RoomDef {
  id: string;
  /** area name banner shown on first entry */
  name: string | null;
  grid: string[];
  spawns: SpawnEntry[];
  exits: ExitDef[];
  gates?: GateDef[];
  music: "overworld" | "boss" | "victory";
  /** legend char overrides for this room */
  legend?: Legend;
}

export interface WorldDef {
  startRoom: string;
  rooms: Record<string, RoomDef>;
}
