import { describe, expect, it } from "vitest";

import {
  getDashboardTotals,
  getGoalAlert,
  getSpendingAlert,
  summarizeCategories,
  validateEntryDraft,
  validateGoalDraft,
  type MoneyEntry,
  type SavingsGoal,
} from "@/lib/moneywise";

const goal: SavingsGoal = {
  title: "Headphones",
  targetCents: 200000,
  targetDate: "2027-01-07",
};

describe("MoneyWise calculations and validation", () => {
  it("rejects blank, negative, zero, and over-precision entry amounts", () => {
    const validDraft = {
      date: "2026-12-18",
      type: "out" as const,
      category: "Food & snacks",
      amount: "10.00",
      note: "",
    };
    expect(validateEntryDraft({ ...validDraft, amount: "" })).toContain("amount");
    expect(validateEntryDraft({ ...validDraft, amount: "-10" })).toContain("amount");
    expect(validateEntryDraft({ ...validDraft, amount: "0" })).toContain("amount");
    expect(validateEntryDraft({ ...validDraft, amount: "1.001" })).toContain("amount");
    expect(validateEntryDraft(validDraft)).toBeNull();
  });

  it("rejects impossible calendar dates and missing required dates", () => {
    const validDraft = {
      date: "2026-12-18",
      type: "in" as const,
      category: "Pocket money",
      amount: "55",
      note: "",
    };
    expect(validateEntryDraft({ ...validDraft, date: "2026-02-31" })).toContain("real calendar date");
    expect(validateEntryDraft({ ...validDraft, date: "" })).toContain("date");
  });

  it("calculates received, spent, and current balance from saved entries", () => {
    const entries: MoneyEntry[] = [
      { id: "in-1", date: "2026-12-18", type: "in", category: "Pocket money", amountCents: 10000, note: "", createdAt: 2 },
      { id: "out-1", date: "2026-12-18", type: "out", category: "Food & snacks", amountCents: 2500, note: "", createdAt: 1 },
    ];
    expect(getDashboardTotals(entries)).toEqual({ totalReceived: 10000, totalSpent: 2500, balance: 7500 });
  });

  it("calculates the daily amount needed and names the remaining days", () => {
    expect(getGoalAlert(90000, goal, new Date(2026, 11, 18, 12))).toBe(
      "Save ₹55.00 a day to reach your goal in 20 days.",
    );
  });

  it("shows the leading spending category as a share of all expenses", () => {
    const entries: MoneyEntry[] = [
      { id: "snack-1", date: "2026-12-18", type: "out", category: "Food & snacks", amountCents: 4500, note: "", createdAt: 2 },
      { id: "travel-1", date: "2026-12-18", type: "out", category: "Travel", amountCents: 5500, note: "", createdAt: 1 },
      { id: "income-1", date: "2026-12-18", type: "in", category: "Pocket money", amountCents: 10000, note: "", createdAt: 0 },
    ];
    expect(summarizeCategories(entries)).toEqual([
      { category: "Travel", amountCents: 5500, sharePercent: 55 },
      { category: "Food & snacks", amountCents: 4500, sharePercent: 45 },
    ]);
    expect(getSpendingAlert(entries)).toContain("Travel is 55% of your spending.");
  });

  it("requires a real date and a positive target for a savings goal", () => {
    const validDraft = { title: "Trip", amount: "500", targetDate: "2027-01-07" };
    expect(validateGoalDraft({ ...validDraft, amount: "-1" })).toContain("target amount");
    expect(validateGoalDraft({ ...validDraft, targetDate: "2027-02-30" })).toContain("real calendar date");
    expect(validateGoalDraft(validDraft)).toBeNull();
  });
});