import {
  createEmptyData,
  parseStoredData,
  type StoredMoneywiseData,
} from "@/lib/moneywise";

/** Demo data stays in memory; personal data stays in this browser. */
export type DataMode = "mock" | "browser";

export const MODE_STORAGE_KEY = "moneywise.data-mode.v1";
export const LEGACY_GUEST_NAME_KEY = "moneywise.guest-name.v1";

export function parseMode(value: string | null): DataMode | null {
  if (value === "mock") return "mock";
  if (value === "browser" || value === "guest" || value === "account") return "browser";
  return null;
}

/** New and legacy account selections now open the local browser store. */
export function resolveActiveMode(stored: DataMode | null): DataMode {
  return stored ?? "browser";
}

/**
 * Browser data never holds demo entries: it does not fall back to them, and demo entries an
 * earlier version saved into the browser (ids starting "sample-") are dropped with their demo goal.
 */
export function parseBrowserData(raw: string | null, now = new Date()): StoredMoneywiseData {
  const data = parseStoredData(raw, now, createEmptyData);
  const entries = data.entries.filter((entry) => !entry.id.startsWith("sample-"));
  if (entries.length === data.entries.length) return data;
  const demoGoal = data.goal.title === "New headphones" && data.goal.targetCents === 220000;
  return { entries, goal: demoGoal ? createEmptyData(now).goal : data.goal };
}
