import { describe, expect, it } from "vitest";
import { parseStatement } from "./csv-import";
import { accountJson, expensesCsv, type ExportData } from "./export";

const on = (day: string) => new Date(`${day}T00:00:00.000Z`);

const expenses = [
  { date: on("2026-11-09"), amount: 19950, note: 'Dinner, "the usual"', category: "Food" },
  { date: on("2026-11-01"), amount: 1800000, note: null, category: "Rent" },
];

describe("expensesCsv", () => {
  it("writes a header and one row per expense, with quoting", () => {
    expect(expensesCsv(expenses, "INR").replace(/^﻿/, "").split("\r\n")).toEqual([
      "Date,Note,Amount,Category,Currency",
      '2026-11-09,"Dinner, ""the usual""",199.50,Food,INR',
      "2026-11-01,,18000.00,Rent,INR",
      "",
    ]);
  });

  it("starts with a byte-order mark for Excel", () => {
    expect(expensesCsv([], "INR").startsWith("﻿")).toBe(true);
  });

  it("still has a header when there are no expenses", () => {
    expect(expensesCsv([], "INR")).toContain("Date,Note,Amount,Category,Currency");
  });

  it("stops notes and category names from running as spreadsheet formulas", () => {
    const csv = expensesCsv(
      [
        { date: on("2026-11-09"), amount: 100, note: '=HYPERLINK("http://x")', category: "+cmd" },
        { date: on("2026-11-09"), amount: 100, note: "@sum", category: "-1" },
      ],
      "INR",
    );
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(csv).toContain("'+cmd");
    expect(csv).toContain("'@sum");
    expect(csv).toContain("'-1");
  });

  it("can be imported again with the same dates, amounts and notes", () => {
    const result = parseStatement(expensesCsv(expenses, "INR"), "2026-11-30");
    expect(result.ok && result.rows.map(({ date, amount, note }) => ({ date, amount, note }))).toEqual([
      { date: "2026-11-09", amount: 19950, note: 'Dinner, "the usual"' },
      { date: "2026-11-01", amount: 1800000, note: "" },
    ]);
  });
});

describe("accountJson", () => {
  const data: ExportData = {
    account: {
      email: "a@example.com",
      name: null,
      currency: "INR",
      timeZone: "Asia/Kolkata",
      createdAt: on("2026-01-02"),
    },
    categories: ["Food", "Rent"],
    expenses,
    recurring: [
      { amount: 64900, note: "Netflix", category: "Food", dayOfMonth: 2, startMonth: "2026-01", active: true },
    ],
    budgets: [{ month: "2026-11", amount: 4500000, category: null }],
  };

  it("holds every section, with amounts in whole units", () => {
    const parsed = JSON.parse(accountJson(data, on("2026-11-30")));
    expect(parsed.exportedAt).toBe("2026-11-30T00:00:00.000Z");
    expect(parsed.account.email).toBe("a@example.com");
    expect(parsed.categories).toEqual(["Food", "Rent"]);
    expect(parsed.expenses[0]).toEqual({
      date: "2026-11-09",
      amount: "199.50",
      category: "Food",
      note: 'Dinner, "the usual"',
    });
    expect(parsed.recurring[0].amount).toBe("649.00");
    expect(parsed.budgets[0]).toEqual({ month: "2026-11", amount: "45000.00", category: null });
  });
});
