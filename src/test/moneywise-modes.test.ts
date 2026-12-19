import { describe, expect, it } from "vitest";

import { createStarterData, type MoneyEntry } from "@/lib/moneywise";
import {
  parseBrowserData,
  parseMode,
  resolveActiveMode,
} from "@/lib/moneywise-modes";

describe("MoneyWise browser-only data modes", () => {
  it("opens new installs in browser mode and keeps demo data separate", () => {
    const now = new Date(2026, 11, 18, 12);
    expect(resolveActiveMode(parseMode(null))).toBe("browser");
    expect(parseBrowserData(null, now).entries).toEqual([]);
    expect(createStarterData(now).entries.length).toBeGreaterThan(0);
  });

  it("keeps personal entries and goals in browser storage", () => {
    const entry: MoneyEntry = { id: "g-1", date: "2026-12-18", type: "in", category: "Gift", amountCents: 5000, note: "", createdAt: 1 };
    const goal = { title: "Trip", targetCents: 90000, targetDate: "2027-01-07" };
    expect(parseBrowserData(JSON.stringify({ entries: [entry], goal }))).toEqual({ entries: [entry], goal });
  });

  it("drops legacy demo entries from browser storage while keeping personal entries", () => {
    const now = new Date(2026, 11, 18, 12);
    const own: MoneyEntry = { id: "g-2", date: "2026-12-18", type: "out", category: "Travel", amountCents: 3000, note: "Auto", createdAt: 9 };
    const starter = createStarterData(now);
    const cleaned = parseBrowserData(JSON.stringify({ entries: [...starter.entries, own], goal: starter.goal }), now);
    expect(cleaned.entries).toEqual([own]);
    expect(cleaned.goal.title).toBe("My savings goal");
  });

  it("maps saved guest and account selections to browser storage without sign-in", () => {
    expect(parseMode("guest")).toBe("browser");
    expect(parseMode("account")).toBe("browser");
    expect(parseMode("mock")).toBe("mock");
    expect(resolveActiveMode(null)).toBe("browser");
    expect(resolveActiveMode("mock")).toBe("mock");
    expect(resolveActiveMode("browser")).toBe("browser");
    expect(parseMode("something-else")).toBeNull();
  });
});
