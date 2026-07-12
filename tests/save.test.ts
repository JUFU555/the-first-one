import { describe, it, expect } from "vitest";
import { defaultSave, migrate, exportCode, importCode } from "../src/engine/save";

describe("save shape", () => {
  it("migrate accepts a valid v1 save", () => {
    const s = defaultSave();
    expect(migrate(s)).toEqual(s);
  });

  it("migrate rejects garbage without throwing", () => {
    expect(migrate(null)).toBeNull();
    expect(migrate("lol")).toBeNull();
    expect(migrate({ version: 99 })).toBeNull();
    expect(migrate({ version: 1, swordTier: "not a number" })).toBeNull();
  });
});

describe("save codes (device transfer / eviction insurance)", () => {
  it("round-trips through export/import", () => {
    const s = defaultSave();
    s.swordTier = 5;
    s.flags.push("bug_dead");
    s.collected.push("w1-cart");
    const code = exportCode(s);
    expect(importCode(code)).toEqual(s);
  });

  it("rejects a corrupted code gracefully", () => {
    expect(importCode("definitely not base64!!!")).toBeNull();
    expect(importCode("")).toBeNull();
  });

  it("tolerates surrounding whitespace (kids paste sloppily)", () => {
    const s = defaultSave();
    expect(importCode(`  ${exportCode(s)}\n`)).toEqual(s);
  });
});
