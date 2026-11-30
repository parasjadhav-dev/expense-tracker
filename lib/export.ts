import Papa from "papaparse";
import { paiseToRupeesInput } from "@/lib/money";

// The files behind "Download my data". Pure: the rows are passed in, nothing here
// touches the database.

type ExportExpense = {
  date: Date;
  amount: number; // minor units
  note: string | null;
  category: string;
};

export type ExportData = {
  account: {
    email: string;
    name: string | null;
    currency: string;
    timeZone: string;
    createdAt: Date;
  };
  categories: string[];
  expenses: ExportExpense[];
  recurring: {
    amount: number;
    note: string | null;
    category: string;
    dayOfMonth: number;
    startMonth: string;
    active: boolean;
  }[];
  budgets: { month: string; amount: number; category: string | null }[];
};

const day = (date: Date) => date.toISOString().slice(0, 10);

// Expenses as a spreadsheet. The column names are ones the CSV import reads, so
// the file can be imported again.
export function expensesCsv(expenses: ExportExpense[], currency: string): string {
  const csv = Papa.unparse(
    {
      fields: ["Date", "Note", "Amount", "Category", "Currency"],
      data: expenses.map((e) => [
        day(e.date),
        e.note ?? "",
        paiseToRupeesInput(e.amount),
        e.category,
        currency,
      ]),
    },
    // A note such as "=HYPERLINK(...)" must stay text when the file is opened in
    // a spreadsheet, not run as a formula.
    { escapeFormulae: true },
  );
  // The byte-order mark makes Excel read the file as UTF-8.
  return `﻿${csv}\r\n`;
}

// Everything the user has entered. No password hash, tokens or internal ids.
export function accountJson(data: ExportData, exportedAt: Date): string {
  const money = (minor: number) => paiseToRupeesInput(minor);
  return JSON.stringify(
    {
      exportedAt: exportedAt.toISOString(),
      account: { ...data.account, createdAt: data.account.createdAt.toISOString() },
      categories: data.categories,
      expenses: data.expenses.map((e) => ({
        date: day(e.date),
        amount: money(e.amount),
        category: e.category,
        note: e.note,
      })),
      recurring: data.recurring.map((r) => ({ ...r, amount: money(r.amount) })),
      budgets: data.budgets.map((b) => ({ ...b, amount: money(b.amount) })),
    },
    null,
    2,
  );
}
