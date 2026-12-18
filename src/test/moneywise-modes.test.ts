import { describe, expect, it } from "vitest";

import { createStarterData, type MoneyEntry } from "@/lib/moneywise";
import {
  cleanGuestName,
  entryToRow,
  goalToRow,
  parseGuestData,
  parseMode,
  resolveActiveMode,
  rowToEntry,
  rowToGoal,
} from "@/lib/moneywise-modes";

describe("MoneyWise data modes", () => {
  it("starts a guest with no entries, while mock data comes pre-loaded", () => {
    const now = new Date(2026, 11, 18, 12);
    expect(parseGuestData(null, now).entries).toEqual([]);
    expect(createStarterData(now).entries.length).toBeGreaterThan(0);
  });

  it("keeps what a guest saved in the browser", () => {
    const entry: MoneyEntry = { id: "g-1", date: "2026-12-18", type: "in", category: "Gift", amountCents: 5000, note: "", createdAt: 1 };
    const goal = { title: "Trip", targetCents: 90000, targetDate: "2027-01-07" };
    expect(parseGuestData(JSON.stringify({ entries: [entry], goal }))).toEqual({ entries: [entry], goal });
  });

  it("drops demo entries an earlier version saved into guest storage, keeping the guest's own", () => {
    const now = new Date(2026, 11, 18, 12);
    const own: MoneyEntry = { id: "g-2", date: "2026-12-18", type: "out", category: "Travel", amountCents: 3000, note: "Auto", createdAt: 9 };
    const starter = createStarterData(now);
    const cleaned = parseGuestData(JSON.stringify({ entries: [...starter.entries, own], goal: starter.goal }), now);
    expect(cleaned.entries).toEqual([own]);
    expect(cleaned.goal.title).toBe("My savings goal");
  });

  it("asks a guest for a real name of up to 30 characters", () => {
    expect(cleanGuestName("  Asha   Rao ")).toBe("Asha Rao");
    expect(cleanGuestName("   ")).toBeNull();
    expect(cleanGuestName(null)).toBeNull();
    expect(cleanGuestName("x".repeat(31))).toBeNull();
  });

  it("only uses account mode while someone is signed in", () => {
    expect(resolveActiveMode("account", false)).toBeNull();
    expect(resolveActiveMode("account", true)).toBe("account");
    expect(resolveActiveMode("mock", true)).toBe("mock");
    expect(resolveActiveMode("guest", false)).toBe("guest");
    expect(resolveActiveMode(null, true)).toBeNull();
    expect(parseMode("something-else")).toBeNull();
  });

  it("saves account entries and the goal under the signed-in person's id", () => {
    const entry: MoneyEntry = { id: "a-1", date: "2026-12-18", type: "out", category: "Travel", amountCents: 7500, note: "Bus", createdAt: 42 };
    const row = entryToRow(entry, "user-1");
    expect(row).toEqual({
      id: "a-1",
      user_id: "user-1",
      entry_date: "2026-12-18",
      entry_type: "out",
      category: "Travel",
      amount_cents: 7500,
      note: "Bus",
      created_at: 42,
    });
    expect(rowToEntry(row)).toEqual(entry);

    const goal = { title: "Trip", targetCents: 90000, targetDate: "2027-01-07" };
    expect(goalToRow(goal, "user-1")).toEqual({ user_id: "user-1", title: "Trip", target_cents: 90000, target_date: "2027-01-07" });
    expect(rowToGoal(goalToRow(goal, "user-1"))).toEqual(goal);
    expect(rowToGoal(null)).toBeNull();
  });
});
