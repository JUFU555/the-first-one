/**
 * Versioned localStorage save with migration. Losing the kid's save is the one
 * unforgivable bug: all access is try/caught (Safari private mode throws) and
 * the shape is validated on load.
 */

export interface SaveV1 {
  version: 1;
  playerName: string;
  swordTier: number;
  maxHp: number;
  hp: number;
  room: string;
  checkpoint: string;
  flags: string[];
  collected: string[];
  absorbed: string[];
  playTimeSec: number;
}

const KEY = "the_first_one_save";

export function defaultSave(): SaveV1 {
  return {
    version: 1,
    playerName: "ENZO",
    swordTier: 0,
    maxHp: 6, // half-hearts: 3 hearts
    hp: 6,
    room: "w1-01",
    checkpoint: "w1-01",
    flags: [],
    collected: [],
    absorbed: [],
    playTimeSec: 0,
  };
}

function isValid(s: unknown): s is SaveV1 {
  if (typeof s !== "object" || s === null) return false;
  const o = s as Record<string, unknown>;
  return (
    o.version === 1 &&
    typeof o.swordTier === "number" &&
    typeof o.hp === "number" &&
    typeof o.maxHp === "number" &&
    typeof o.room === "string" &&
    typeof o.checkpoint === "string" &&
    Array.isArray(o.flags) &&
    Array.isArray(o.collected) &&
    Array.isArray(o.absorbed)
  );
}

/** Migrate older shapes forward. (v1 is the first shape; hook for the future.) */
export function migrate(raw: unknown): SaveV1 | null {
  if (isValid(raw)) return raw;
  return null;
}

export function loadSave(): SaveV1 {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const migrated = migrate(JSON.parse(raw));
    return migrated ?? defaultSave();
  } catch {
    return defaultSave();
  }
}

export function writeSave(save: SaveV1): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Private mode / quota — play on, the export code still works.
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Base64 save code for the pause menu (eviction insurance / device transfer). */
export function exportCode(save: SaveV1): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(save))));
}

export function importCode(code: string): SaveV1 | null {
  try {
    return migrate(JSON.parse(decodeURIComponent(escape(atob(code.trim())))));
  } catch {
    return null;
  }
}
