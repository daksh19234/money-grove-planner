export type EntryType = "in" | "out";

export type MoneyEntry = {
  id: string;
  date: string;
  type: EntryType;
  category: string;
  amountCents: number;
  note: string;
  createdAt: number;
};

export type SavingsGoal = {
  title: string;
  targetCents: number;
  targetDate: string;
};

export type StoredMoneywiseData = {
  entries: MoneyEntry[];
  goal: SavingsGoal;
};

export type EntryDraft = {
  date: string;
  type: EntryType;
  category: string;
  amount: string;
  note: string;
};

export type GoalDraft = {
  title: string;
  amount: string;
  targetDate: string;
};

export type CategorySummary = {
  category: string;
  amountCents: number;
  sharePercent: number;
};

export type MonthlySpendingSummary = {
  month: string;
  label: string;
  fullLabel: string;
  amountCents: number;
};

export const STORAGE_KEY = "moneywise.browser-data.v1";

export const INCOME_CATEGORIES = ["Pocket money", "Gift", "Other income"] as const;
export const EXPENSE_CATEGORIES = [
  "Food & snacks",
  "Travel",
  "Books & supplies",
  "Entertainment",
  "School",
  "Other",
] as const;

export function localDateValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidDateValue(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isFinite(parsed.getTime()) && localDateValue(parsed) === value;
}

export function shiftDate(value: string, days: number): string {
  const parts = value.split("-").map(Number);
  const year = parts[0] ?? 2000;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  const shifted = new Date(year, month - 1, day + days, 12);
  return localDateValue(shifted);
}

export function formatRupees(amountCents: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amountCents / 100);
}

export function formatDate(value: string, options?: Intl.DateTimeFormatOptions): string {
  if (!isValidDateValue(value)) return value;
  const [yearText, monthText, dayText] = value.split("-");
  const year = Number(yearText ?? 2000);
  const month = Number(monthText ?? 1);
  const day = Number(dayText ?? 1);
  const date = new Date(year, month - 1, day, 12);
  return new Intl.DateTimeFormat("en-IN", options ?? { day: "numeric", month: "short" }).format(date);
}

export function amountToCents(value: string): number | null {
  const normalized = value.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const amount = Number(normalized);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const cents = Math.round(amount * 100);
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
}

export function validateEntryDraft(draft: EntryDraft): string | null {
  if (!draft.date.trim()) return "Choose a date for this entry.";
  if (!isValidDateValue(draft.date)) return "Enter a real calendar date.";
  if (!draft.category.trim()) return "Choose a category.";
  const allowedCategories = draft.type === "in" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (!allowedCategories.includes(draft.category as never)) return "Choose a category from the list.";
  if (amountToCents(draft.amount) === null) return "Enter an amount greater than ₹0, using up to 2 decimal places.";
  return null;
}

export function validateGoalDraft(draft: GoalDraft): string | null {
  if (draft.title.trim().length > 48) return "Keep the goal name under 48 characters.";
  if (amountToCents(draft.amount) === null) return "Enter a target amount greater than ₹0.";
  if (!draft.targetDate.trim()) return "Choose a date for your goal.";
  if (!isValidDateValue(draft.targetDate)) return "Enter a real calendar date.";
  return null;
}

export function buildEntry(draft: EntryDraft, existing?: MoneyEntry): MoneyEntry {
  const amountCents = amountToCents(draft.amount);
  if (amountCents === null || validateEntryDraft(draft)) {
    throw new Error("This entry is not valid yet.");
  }
  return {
    id: existing?.id ?? globalThis.crypto.randomUUID(),
    date: draft.date,
    type: draft.type,
    category: draft.category,
    amountCents,
    note: draft.note.trim(),
    createdAt: existing?.createdAt ?? Date.now(),
  };
}

export function createStarterData(now = new Date()): StoredMoneywiseData {
  const today = localDateValue(now);
  const entries: MoneyEntry[] = [
    { id: "sample-income-today", date: today, type: "in", category: "Pocket money", amountCents: 150000, note: "Weekly allowance", createdAt: 8 },
    { id: "sample-snacks-1", date: shiftDate(today, -1), type: "out", category: "Food & snacks", amountCents: 14500, note: "Lunch with friends", createdAt: 7 },
    { id: "sample-travel-1", date: shiftDate(today, -2), type: "out", category: "Travel", amountCents: 7500, note: "Bus fare", createdAt: 6 },
    { id: "sample-books-1", date: shiftDate(today, -3), type: "out", category: "Books & supplies", amountCents: 32000, note: "Science workbook", createdAt: 5 },
    { id: "sample-entertainment-1", date: shiftDate(today, -4), type: "out", category: "Entertainment", amountCents: 12000, note: "Movie night", createdAt: 4 },
    { id: "sample-snacks-2", date: shiftDate(today, -5), type: "out", category: "Food & snacks", amountCents: 8500, note: "After-school snack", createdAt: 3 },
    { id: "sample-income-last-week", date: shiftDate(today, -6), type: "in", category: "Gift", amountCents: 50000, note: "Birthday gift", createdAt: 2 },
    { id: "sample-travel-2", date: shiftDate(today, -6), type: "out", category: "Travel", amountCents: 6500, note: "Metro ride", createdAt: 1 },
  ];
  return {
    entries,
    goal: {
      title: "New headphones",
      targetCents: 220000,
      targetDate: shiftDate(today, 28),
    },
  };
}

/** Real-data modes start with no entries and a neutral goal the person can rename. */
export function createEmptyData(now = new Date()): StoredMoneywiseData {
  return {
    entries: [],
    goal: {
      title: "My savings goal",
      targetCents: 100000,
      targetDate: shiftDate(localDateValue(now), 30),
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isMoneyEntry(value: unknown): value is MoneyEntry {
  if (!isRecord(value)) return false;
  const type = value["type"];
  const category = value["category"];
  const categories = type === "in" ? INCOME_CATEGORIES : type === "out" ? EXPENSE_CATEGORIES : [];
  return (
    typeof value["id"] === "string" &&
    isValidDateValue(String(value["date"] ?? "")) &&
    (type === "in" || type === "out") &&
    typeof category === "string" &&
    categories.includes(category as never) &&
    typeof value["amountCents"] === "number" &&
    Number.isSafeInteger(value["amountCents"]) &&
    value["amountCents"] > 0 &&
    typeof value["note"] === "string" &&
    typeof value["createdAt"] === "number" &&
    Number.isFinite(value["createdAt"])
  );
}

export function isSavingsGoal(value: unknown): value is SavingsGoal {
  if (!isRecord(value)) return false;
  return (
    typeof value["title"] === "string" &&
    value["title"].length <= 48 &&
    typeof value["targetCents"] === "number" &&
    Number.isSafeInteger(value["targetCents"]) &&
    value["targetCents"] > 0 &&
    typeof value["targetDate"] === "string" &&
    isValidDateValue(value["targetDate"])
  );
}

export function parseStoredData(
  raw: string | null,
  now = new Date(),
  fallback: (now: Date) => StoredMoneywiseData = createStarterData,
): StoredMoneywiseData {
  if (!raw) return fallback(now);
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return fallback(now);
    const entries = Array.isArray(parsed["entries"]) ? parsed["entries"].filter(isMoneyEntry) : [];
    const goal = isSavingsGoal(parsed["goal"]) ? parsed["goal"] : fallback(now).goal;
    return { entries, goal };
  } catch {
    return fallback(now);
  }
}

export function sortEntriesNewestFirst(entries: MoneyEntry[]): MoneyEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

export function summarizeCategories(entries: MoneyEntry[]): CategorySummary[] {
  const totals = new Map<string, number>();
  for (const entry of entries) {
    if (entry.type === "out") {
      totals.set(entry.category, (totals.get(entry.category) ?? 0) + entry.amountCents);
    }
  }
  const totalSpent = [...totals.values()].reduce((sum, amount) => sum + amount, 0);
  return [...totals.entries()]
    .map(([category, amountCents]) => ({
      category,
      amountCents,
      sharePercent: totalSpent > 0 ? Math.round((amountCents / totalSpent) * 100) : 0,
    }))
    .sort((a, b) => b.amountCents - a.amountCents);
}

/** Returns the last six calendar months of expenses, including months with no spending. */
export function summarizeMonthlySpending(
  entries: MoneyEntry[],
  now = new Date(),
  monthCount = 6,
): MonthlySpendingSummary[] {
  const count = Number.isFinite(monthCount) ? Math.max(1, Math.floor(monthCount)) : 6;
  const totals = new Map<string, number>();
  const months: MonthlySpendingSummary[] = [];

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1, 12);
    const year = date.getFullYear();
    const monthNumber = String(date.getMonth() + 1).padStart(2, "0");
    const key = `${year}-${monthNumber}`;
    months.push({
      month: key,
      label: new Intl.DateTimeFormat("en-IN", { month: "short" }).format(date),
      fullLabel: new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(date),
      amountCents: 0,
    });
    totals.set(key, 0);
  }

  for (const entry of entries) {
    if (entry.type !== "out") continue;
    const key = entry.date.slice(0, 7);
    if (totals.has(key)) totals.set(key, (totals.get(key) ?? 0) + entry.amountCents);
  }

  return months.map((month) => ({ ...month, amountCents: totals.get(month.month) ?? 0 }));
}

export function getMonthlySpendingComparison(currentCents: number, previousCents: number): string {
  if (previousCents <= 0) {
    return currentCents <= 0
      ? "No expenses recorded this month yet."
      : `You’ve recorded ${formatRupees(currentCents)} this month. Add last month’s expenses to compare.`;
  }
  const difference = currentCents - previousCents;
  if (difference === 0) return "You’ve spent the same amount as last month.";
  const percent = Math.max(1, Math.round((Math.abs(difference) / previousCents) * 100));
  const direction = difference > 0 ? "more" : "less";
  return `You spent ${percent}% ${direction} than last month (${formatRupees(Math.abs(difference))} ${direction}).`;
}

export function getDashboardTotals(entries: MoneyEntry[]) {
  const totalReceived = entries.reduce(
    (sum, entry) => sum + (entry.type === "in" ? entry.amountCents : 0),
    0,
  );
  const totalSpent = entries.reduce(
    (sum, entry) => sum + (entry.type === "out" ? entry.amountCents : 0),
    0,
  );
  return { totalReceived, totalSpent, balance: totalReceived - totalSpent };
}

export function getGoalProgress(balanceCents: number, targetCents: number): number {
  if (targetCents <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((Math.max(0, balanceCents) / targetCents) * 100)));
}

export function getGoalAlert(balanceCents: number, goal: SavingsGoal, now = new Date()): string {
  const remaining = Math.max(0, goal.targetCents - Math.max(0, balanceCents));
  if (remaining === 0) return `You reached your ${goal.title.toLowerCase()} goal. Brilliant work!`;
  const today = localDateValue(now);
  const todayUtc = Date.parse(`${today}T00:00:00Z`);
  const targetUtc = Date.parse(`${goal.targetDate}T00:00:00Z`);
  const calendarDays = Math.round((targetUtc - todayUtc) / 86_400_000);
  if (calendarDays < 0) {
    return `${formatRupees(remaining)} left to save. Your goal date has passed—choose a new date to make a plan.`;
  }
  const daysRemaining = Math.max(1, calendarDays);
  const dailyAmount = Math.ceil(remaining / daysRemaining);
  return `Save ${formatRupees(dailyAmount)} a day to reach your goal in ${daysRemaining} ${daysRemaining === 1 ? "day" : "days"}.`;
}

export function getSpendingAlert(entries: MoneyEntry[]): string {
  const [topCategory] = summarizeCategories(entries);
  if (!topCategory) return "Add a few expenses to see where your money is going.";
  return `${topCategory.category} is ${topCategory.sharePercent}% of your spending. Small choices add up!`;
}