/**
 * localStorage-backed persistence for visit progress.
 *
 * Visited state is a map of station name → ISO date string (YYYY-MM-DD) or null.
 * A key's presence means "visited"; the value records *when* (null = visited,
 * date unknown). Storing the map shape from the start leaves room for the
 * per-station date feature without a later migration.
 */

import type { Line } from "./data";

export type Visited = Record<string, string | null>;

const STORAGE_KEY = "a-through-t:v1";
const LINES_KEY = "a-through-t:lines:v1";

/** Today's date as a YYYY-MM-DD string in the user's local timezone. */
export function today(): string {
  const d = new Date();
  const tzOffset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
}

/**
 * Load saved progress, keeping only names that still exist in the current map.
 *
 * @param known - Set of currently valid station names; stale keys are dropped.
 * @returns The visited map plus whether localStorage is usable for writes.
 */
export function loadVisited(known: Set<string>): { visited: Visited; persists: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { visited: {}, persists: true };
    const parsed: unknown = JSON.parse(raw);
    const visited: Visited = {};
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      for (const [name, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (!known.has(name)) continue;
        visited[name] = typeof value === "string" ? value : null;
      }
    }
    return { visited, persists: true };
  } catch {
    // Storage unavailable (private mode, blocked cookies, quota): run in-memory.
    return { visited: {}, persists: false };
  }
}

/**
 * Persist the visited map.
 *
 * @returns True on success, false if the write was rejected (e.g. quota/private mode).
 */
export function saveVisited(visited: Visited): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(visited));
    return true;
  } catch {
    return false;
  }
}

/** Station data synced from the MBTA API, with the time it was fetched. */
export interface SyncedLines {
  lines: Line[];
  syncedAt: string;
}

/**
 * Load the last MBTA-synced station data, if any.
 *
 * @returns The cached lines and sync timestamp, or null if nothing valid is stored.
 */
export function loadLines(): SyncedLines | null {
  try {
    const raw = localStorage.getItem(LINES_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      Array.isArray((parsed as SyncedLines).lines) &&
      (parsed as SyncedLines).lines.length > 0 &&
      typeof (parsed as SyncedLines).syncedAt === "string"
    ) {
      return parsed as SyncedLines;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Persist MBTA-synced station data.
 *
 * @returns True on success, false if the write was rejected (e.g. quota/private mode).
 */
export function saveLines(synced: SyncedLines): boolean {
  try {
    localStorage.setItem(LINES_KEY, JSON.stringify(synced));
    return true;
  } catch {
    return false;
  }
}
