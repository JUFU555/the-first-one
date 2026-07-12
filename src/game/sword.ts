/**
 * The Patch Blade's absorption rule, kept pure so it's testable and so the
 * rule reads like the design: absorption is MAX, not additive — beat one
 * strong enemy and you fight at its level. Bosses grant nothing, ever.
 */

import type { EnemyDef } from "../data/enemies";

export function absorbTier(currentTier: number, defeated: EnemyDef): number {
  if (!defeated.grantsPower) return currentTier; // bosses give you NOTHING
  return Math.max(currentTier, defeated.tier);
}

/** True when this kill should fire the absorb celebration. */
export function absorbs(currentTier: number, defeated: EnemyDef): boolean {
  return absorbTier(currentTier, defeated) > currentTier;
}
