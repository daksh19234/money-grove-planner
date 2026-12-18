import type { Database } from "@/integrations/supabase/types";
import {
  createEmptyData,
  isMoneyEntry,
  isSavingsGoal,
  parseStoredData,
  type MoneyEntry,
  type SavingsGoal,
  type StoredMoneywiseData,
} from "@/lib/moneywise";

/** mock = demo entries kept in memory, guest = this browser only, account = the signed-in person's saved data. */
export type DataMode = "mock" | "guest" | "account";

export const MODE_STORAGE_KEY = "moneywise.data-mode.v1";

type MoneyEntryRow = Database["public"]["Tables"]["money_entries"]["Row"];
type SavingsGoalRow = Database["public"]["Tables"]["savings_goals"]["Row"];

export function parseMode(value: string | null): DataMode | null {
  return value === "mock" || value === "guest" || value === "account" ? value : null;
}

/** Account mode only counts while someone is signed in; otherwise the person has to choose again. */
export function resolveActiveMode(stored: DataMode | null, signedIn: boolean): DataMode | null {
  if (stored === "account" && !signedIn) return null;
  return stored;
}

export const GUEST_NAME_KEY = "moneywise.guest-name.v1";
export const GUEST_NAME_MAX = 30;

/** Returns the cleaned-up name, or null when it is blank or too long. */
export function cleanGuestName(value: string | null): string | null {
  const name = (value ?? "").trim().replace(/\s+/g, " ");
  return name.length > 0 && name.length <= GUEST_NAME_MAX ? name : null;
}

/**
 * Guest data never holds demo entries: it does not fall back to them, and demo entries an
 * earlier version saved into the browser (ids starting "sample-") are dropped with their demo goal.
 */
export function parseGuestData(raw: string | null, now = new Date()): StoredMoneywiseData {
  const data = parseStoredData(raw, now, createEmptyData);
  const entries = data.entries.filter((entry) => !entry.id.startsWith("sample-"));
  if (entries.length === data.entries.length) return data;
  const demoGoal = data.goal.title === "New headphones" && data.goal.targetCents === 220000;
  return { entries, goal: demoGoal ? createEmptyData(now).goal : data.goal };
}

export function entryToRow(entry: MoneyEntry, userId: string): MoneyEntryRow {
  return {
    id: entry.id,
    user_id: userId,
    entry_date: entry.date,
    entry_type: entry.type,
    category: entry.category,
    amount_cents: entry.amountCents,
    note: entry.note,
    created_at: entry.createdAt,
  };
}

export function rowToEntry(row: Omit<MoneyEntryRow, "user_id">): MoneyEntry | null {
  const candidate = {
    id: row.id,
    date: row.entry_date,
    type: row.entry_type,
    category: row.category,
    amountCents: row.amount_cents,
    note: row.note,
    createdAt: Number(row.created_at),
  };
  return isMoneyEntry(candidate) ? candidate : null;
}

export function goalToRow(goal: SavingsGoal, userId: string): SavingsGoalRow {
  return {
    user_id: userId,
    title: goal.title,
    target_cents: goal.targetCents,
    target_date: goal.targetDate,
  };
}

export function rowToGoal(row: Omit<SavingsGoalRow, "user_id"> | null): SavingsGoal | null {
  if (!row) return null;
  const candidate = { title: row.title, targetCents: row.target_cents, targetDate: row.target_date };
  return isSavingsGoal(candidate) ? candidate : null;
}
