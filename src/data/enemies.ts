/**
 * Enemy definitions. `tier` is THE central progression number: killing an
 * enemy sets your sword tier to max(current, enemy tier). Bosses have
 * grantsPower: false — Enzo's hard rule: bosses give you NOTHING.
 */

export type AiKind = "hopper" | "chaser" | "flier" | "shooter" | "guard" | "elite" | "boss";

export interface EnemyDef {
  id: string;
  name: string; // shown in the SWORD ABSORBED banner
  tier: number;
  hp: number;
  contactDamage: number; // half-hearts
  attackDamage: number;
  speed: number;
  ai: AiKind;
  sprite: string;
  /** frames of telegraph before a parryable attack — data discipline: >= 18 */
  windupFrames: number;
  aggroRange: number;
  grantsPower: boolean;
  w: number;
  h: number;
}

/** Damage the sword deals at each tier (index = tier). Tune balance HERE. */
export const TIER_DAMAGE = [1, 2, 3, 5, 8, 12, 18] as const;

export function tierDamage(tier: number): number {
  return TIER_DAMAGE[Math.max(0, Math.min(TIER_DAMAGE.length - 1, tier))] ?? 1;
}

export const ENEMIES: Record<string, EnemyDef> = {
  bloop: {
    id: "bloop", name: "BLOOP", tier: 1, hp: 3,
    contactDamage: 1, attackDamage: 1, speed: 0.4,
    ai: "hopper", sprite: "bloop", windupFrames: 0, aggroRange: 0,
    grantsPower: true, w: 12, h: 8,
  },
  cursor: {
    id: "cursor", name: "CURSOR", tier: 2, hp: 4,
    contactDamage: 1, attackDamage: 2, speed: 2.2,
    ai: "chaser", sprite: "cursor", windupFrames: 24, aggroRange: 90,
    grantsPower: true, w: 10, h: 12,
  },
  lagbat: {
    id: "lagbat", name: "LAGBAT", tier: 2, hp: 3,
    contactDamage: 1, attackDamage: 1, speed: 1.0,
    ai: "flier", sprite: "lagbat", windupFrames: 0, aggroRange: 80,
    grantsPower: true, w: 12, h: 8,
  },
  popup: {
    id: "popup", name: "POP-UP", tier: 3, hp: 5,
    contactDamage: 1, attackDamage: 2, speed: 0,
    ai: "shooter", sprite: "popup", windupFrames: 30, aggroRange: 130,
    grantsPower: true, w: 14, h: 12,
  },
  firewall: {
    id: "firewall", name: "FIREWALL", tier: 4, hp: 10,
    contactDamage: 2, attackDamage: 2, speed: 0.3,
    ai: "guard", sprite: "firewall", windupFrames: 28, aggroRange: 60,
    grantsPower: true, w: 14, h: 15,
  },
  knight404: {
    id: "knight404", name: "404 KNIGHT", tier: 5, hp: 20,
    contactDamage: 2, attackDamage: 3, speed: 0.8,
    ai: "elite", sprite: "knight404", windupFrames: 26, aggroRange: 100,
    grantsPower: true, w: 12, h: 22,
  },
  boss_bug: {
    id: "boss_bug", name: "BUG", tier: 6, hp: 60,
    contactDamage: 2, attackDamage: 3, speed: 1.2,
    ai: "boss", sprite: "bloop", windupFrames: 30, aggroRange: 320,
    grantsPower: false, // THE RULE: bosses give you nothing
    w: 28, h: 20,
  },
};

export function enemyDef(id: string): EnemyDef {
  const def = ENEMIES[id];
  if (!def) throw new Error(`unknown enemy ${id}`);
  return def;
}
