/**
 * Named 4-color GBC-style ramps. Slot 0 is darkest, slot 3 brightest.
 * Sprites index into these with chars '1'-'4' ('.' = transparent).
 * Keeping ~12 colors on screen at once is what sells the GBC look.
 */

export type Palette = readonly [string, string, string, string];

export const PALETTES = {
  // The Unfinished Forest — mossy greens over deep blue-black void
  forest_bg: ["#0b0f1a", "#1a2f28", "#3d6647", "#7aa860"] as Palette,
  forest_fg: ["#122019", "#2d5a3a", "#5c9450", "#a8d878"] as Palette,
  // wireframe / void — the "unfinished" parts of the world
  void_grid: ["#0b0f1a", "#16213e", "#2a3a6b", "#4a5fa8"] as Palette,
  // player — warm kid colors that pop against the forest
  player: ["#20160e", "#8a4a2e", "#e08850", "#f8d8a0"] as Palette,
  enemy: ["#160b14", "#5c2a4a", "#a84a6b", "#e888a0"] as Palette,
  elite: ["#0e0e16", "#3a3a5c", "#8888b8", "#e8e8f8"] as Palette,
  boss: ["#180a0a", "#5c2020", "#b84a3a", "#f8a860"] as Palette,
  npc: ["#141208", "#5c5220", "#a89a4a", "#e8dc90"] as Palette,
  hud: ["#0b0f1a", "#8a2030", "#d84a5a", "#f8f8e8"] as Palette,
  // sword tint per tier (0=fists..5+); brightest slot used as blade color
  sword_t0: ["#20160e", "#4a4a4a", "#8a8a8a", "#c8c8c8"] as Palette,
  sword_t1: ["#20160e", "#3d6647", "#5c9450", "#a8d878"] as Palette,
  sword_t2: ["#20160e", "#2a5a8a", "#4a8ac8", "#90d0f8"] as Palette,
  sword_t3: ["#20160e", "#8a6a20", "#c8a030", "#f8e060"] as Palette,
  sword_t4: ["#20160e", "#8a3a20", "#d86830", "#f8a860"] as Palette,
  sword_t5: ["#20160e", "#5c2a8a", "#9050d8", "#d8a0f8"] as Palette,
} as const;

export type PaletteName = keyof typeof PALETTES;

export function swordPalette(tier: number): PaletteName {
  const t = Math.max(0, Math.min(5, tier));
  return `sword_t${t}` as PaletteName;
}
