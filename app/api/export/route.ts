import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { logActionError } from "@/lib/action-errors";
import { toCurrencyCode } from "@/lib/currency";
import { accountJson, expensesCsv } from "@/lib/export";
import { todayIn, toTimeZone } from "@/lib/time";

// "Download my data": /api/export?format=csv (expenses) or json (everything).
// The proxy does not cover /api, so the session check here is the only one.
export async function GET(request: Request): Promise<Response> {
  const userId = (await auth())?.user?.id;
  if (!userId) return new Response("Please log in to download your data.", { status: 401 });

  const format = new URL(request.url).searchParams.get("format");
  if (format !== "csv" && format !== "json") {
    return new Response("Choose format=csv or format=json.", { status: 400 });
  }

  try {
    // Every query is scoped to the signed-in user.
    const user = await db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { email: true, name: true, currency: true, timeZone: true, createdAt: true },
    });
    const currency = toCurrencyCode(user.currency);
    const timeZone = toTimeZone(user.timeZone);
    const expenseRows = await db.expense.findMany({
      where: { userId },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      select: { date: true, amount: true, note: true, category: { select: { name: true } } },
    });
    const expenses = expenseRows.map((row) => ({ ...row, category: row.category.name }));

    let body: string;
    if (format === "csv") {
      body = expensesCsv(expenses, currency);
    } else {
      const [categories, recurring, budgets] = await Promise.all([
        db.category.findMany({ where: { userId }, orderBy: { name: "asc" }, select: { name: true } }),
        db.recurringExpense.findMany({
          where: { userId },
          orderBy: { createdAt: "asc" },
          select: {
            amount: true,
            note: true,
            dayOfMonth: true,
            startMonth: true,
            active: true,
            category: { select: { name: true } },
          },
        }),
        db.budget.findMany({
          where: { userId },
          orderBy: { month: "asc" },
          select: { month: true, amount: true, category: { select: { name: true } } },
        }),
      ]);
      body = accountJson(
        {
          account: { ...user, currency, timeZone },
          categories: categories.map((c) => c.name),
          expenses,
          recurring: recurring.map((r) => ({ ...r, category: r.category.name })),
          budgets: budgets.map((b) => ({ ...b, category: b.category?.name ?? null })),
        },
        new Date(),
      );
    }

    const type = format === "csv" ? "text/csv" : "application/json";
    const filename = `expense-tracker-${format === "csv" ? "expenses" : "data"}-${todayIn(timeZone)}.${format}`;
    return new Response(body, {
      headers: {
        "Content-Type": `${type}; charset=utf-8`,
        "Content-Disposition": `attachment; filename="${filename}"`,
        // A person's own money: never stored by a browser or a proxy.
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    logActionError("export", error);
    return new Response("We could not prepare your download. Please try again.", { status: 500 });
  }
}
