/**
 * Shared world legend: grid char -> tile sprite + collision flags.
 *   #  grass-top ground      =  dirt fill           -  one-way platform
 *   W  wireframe block       ^  spikes (hazard)     B  breakable crack
 *   T  tree top (decor)      V  wire tree (decor)   .  air
 * Marker chars ('s', '1'-'9') are spawn points, handled by the parser.
 */

import { TileFlag, type Legend } from "../../engine/tilemap";

export const WORLD_LEGEND: Legend = {
  "#": { sprite: "tile_ground", flags: TileFlag.SOLID },
  "=": { sprite: "tile_dirt", flags: TileFlag.SOLID },
  "-": { sprite: "tile_platform", flags: TileFlag.ONE_WAY },
  W: { sprite: "tile_wire", flags: TileFlag.SOLID },
  "^": { sprite: "tile_spike", flags: TileFlag.HAZARD },
  B: { sprite: "tile_crack", flags: TileFlag.SOLID | TileFlag.BREAKABLE },
  T: { sprite: "tile_tree_top", flags: TileFlag.NONE },
  V: { sprite: "tile_tree_wire", flags: TileFlag.NONE },
};
