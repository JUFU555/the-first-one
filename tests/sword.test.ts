import { describe, it, expect } from "vitest";
import { absorbTier, absorbs } from "../src/game/sword";
import { ENEMIES, enemyDef, tierDamage, TIER_DAMAGE } from "../src/data/enemies";

describe("the Patch Blade absorption rule", () => {
  it("absorbs a stronger enemy's full tier (max, not additive)", () => {
    expect(absorbTier(0, enemyDef("bloop"))).toBe(1);
    expect(absorbTier(0, enemyDef("knight404"))).toBe(5); // the noob shortcut
    expect(absorbTier(1, enemyDef("firewall"))).toBe(4);
  });

  it("never loses power to a weaker enemy", () => {
    expect(absorbTier(5, enemyDef("bloop"))).toBe(5);
    expect(absorbs(5, enemyDef("bloop"))).toBe(false);
  });

  it("re-killing the same tier does not stack", () => {
    const t1 = absorbTier(0, enemyDef("cursor"));
    expect(absorbTier(t1, enemyDef("cursor"))).toBe(t1);
  });

  it("BOSSES GIVE YOU NOTHING (Enzo's rule)", () => {
    const boss = enemyDef("boss_bug");
    expect(boss.grantsPower).toBe(false);
    expect(absorbTier(0, boss)).toBe(0);
    expect(absorbTier(3, boss)).toBe(3);
    expect(absorbs(0, boss)).toBe(false);
  });
});

describe("enemy data discipline", () => {
  it("tier damage strictly increases", () => {
    for (let i = 1; i < TIER_DAMAGE.length; i++) {
      expect(TIER_DAMAGE[i]).toBeGreaterThan(TIER_DAMAGE[i - 1]!);
    }
  });

  it("tierDamage clamps out-of-range tiers", () => {
    expect(tierDamage(-5)).toBe(TIER_DAMAGE[0]);
    expect(tierDamage(99)).toBe(TIER_DAMAGE[TIER_DAMAGE.length - 1]);
  });

  it("every telegraphed attacker gives at least 18 frames of windup (parry readability)", () => {
    for (const def of Object.values(ENEMIES)) {
      if (["chaser", "guard", "elite", "shooter", "boss"].includes(def.ai)) {
        expect(def.windupFrames, `${def.id} windup`).toBeGreaterThanOrEqual(18);
      }
    }
  });
});
