import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PieChart, Plus, TrendingUp } from "lucide-react";
import { BudgetAlerts } from "@/components/app/budget-alerts";
import { MonthPicker } from "@/components/app/month-picker";
import { BudgetStatus } from "@/components/app/budget-status";
import { CategoryChart } from "@/components/app/category-chart";
import { RecentExpenses } from "@/components/app/recent-expenses";
import { Insights } from "@/components/app/insights";
import { SummaryCards } from "@/components/app/summary-cards";
import { TrendChart } from "@/components/app/trend-chart";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { auth } from "@/lib/auth";
import { generateDueExpenses } from "@/lib/recurring-db";
import { daysInMonth, daysLeftInMonth, safeToSpend } from "@/lib/budget";
import { loadMonthBudgets } from "@/lib/budget-summary";
import { buildCategoryBreakdown } from "@/lib/category-breakdown";
import { getUserPreferences } from "@/lib/currency-db";
import { currentMonth, formatMonth, monthRange, resolveMonth } from "@/lib/expense-filters";
import { getRecentExpenses, getSpendByCategoryBetween, getSpendingByDay } from "@/lib/expenses";
import { buildInsights, previousMonthOf, spentThroughDay } from "@/lib/insights";
import { buildMonthlyTrend, lastMonths } from "@/lib/monthly-trend";
import { todayIn } from "@/lib/time";
import { button, card } from "@/lib/ui";

export const metadata = {
  title: "Dashboard | Expense Tracker",
};

// Hidden on phones: the tab bar's "+" does the same job there.
const addExpenseAction = (
  <Link
    href="/expenses/new"
    className={`${button("primary")} max-md:hidden`}
  >
    <Plus className="size-4" aria-hidden="true" />
    Add expense
  </Link>
);

type SearchParams = Promise<{ month?: string | string[] }>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function DashboardPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <main id="main-content" tabIndex={-1} className="outline-none px-4 py-6 md:px-8 md:py-8">
      <div className="mx-auto w-full max-w-6xl">
        <Suspense fallback={<DashboardSkeleton />}>
          <DashboardContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

// Holds the shape of the page while the real content streams in, so there is no
// blank gap.
function DashboardSkeleton() {
  return (
    <>
      <PageHeader
        title="Dashboard"
        description={<Skeleton className="mt-1 h-4 w-64" />}
        actions={addExpenseAction}
      />
      <div className="flex flex-col gap-4 md:gap-5">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:gap-5">
          <Skeleton className="col-span-2 h-[132px] rounded-2xl" />
          <Skeleton className="h-[132px] rounded-2xl" />
          <Skeleton className="h-[132px] rounded-2xl" />
        </div>
        <div className="grid gap-4 md:grid-cols-3 md:gap-5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[84px] rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-4 md:gap-5 lg:grid-cols-5">
          <Skeleton className="h-[340px] rounded-2xl lg:col-span-3" />
          <Skeleton className="h-[340px] rounded-2xl lg:col-span-2" />
        </div>
        <div className="grid gap-4 md:gap-5 lg:grid-cols-5">
          <Skeleton className="h-[300px] rounded-2xl lg:col-span-3" />
          <Skeleton className="h-[300px] rounded-2xl lg:col-span-2" />
        </div>
      </div>
    </>
  );
}

// Request-time session check on the server. It does not rely on proxy.ts alone.
async function DashboardContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/dashboard");
  }
  const userId = session.user.id;
  // Adds any recurring expenses that have come due since the last visit.
  await generateDueExpenses(userId);

  const { currency, timeZone } = await getUserPreferences(userId);
  // The current month in the user's own time zone, so the numbers match what
  // they see on the calendar.
  const today = todayIn(timeZone);
  const nowMonth = currentMonth(timeZone);
  // ?month=YYYY-MM shows an earlier month. Missing, empty, invalid and future
  // months all fall back to the current one.
  const requested = resolveMonth(first((await searchParams).month), timeZone) ?? nowMonth;
  const month = requested > nowMonth ? nowMonth : requested;
  const isCurrentMonth = month === nowMonth;
  // How far into the month we are: the insights compare it with the same days of
  // the month before, so a half-finished month is not set against a whole one.
  const monthLength = daysInMonth(month);
  const daysElapsed = isCurrentMonth ? Number(today.slice(8, 10)) : monthLength;
  const previousMonth = previousMonthOf(month);
  const previousStart = monthRange(previousMonth).gte;
  const previousCutoff = new Date(
    Date.UTC(
      previousStart.getUTCFullYear(),
      previousStart.getUTCMonth(),
      Math.min(daysElapsed, daysInMonth(previousMonth)) + 1,
    ),
  );
  const [{ summary, looks }, dailyTotals, recent, previousByCategory] =
    await Promise.all([
      loadMonthBudgets(userId, month),
      // The six months ending with the current one.
      getSpendingByDay(userId, lastMonths(month)[0], month),
      getRecentExpenses(userId, { limit: 6, month }),
      getSpendByCategoryBetween(userId, { gte: previousStart, lt: previousCutoff }),
    ]);
  const trend = buildMonthlyTrend({
    endMonth: month,
    inProgressMonth: nowMonth,
    dailyTotals,
  });
  const safe = safeToSpend({
    budget: summary.overall.budget,
    spent: summary.overall.spent,
    daysLeft: daysLeftInMonth(month, today),
  });
  const previousSpentById = new Map(
    previousByCategory.map((entry) => [entry.categoryId, entry.amount]),
  );
  const insights = buildInsights({
    month,
    isCurrentMonth,
    daysElapsed,
    spent: summary.overall.spent,
    previousSpent: spentThroughDay(dailyTotals, previousMonth, daysElapsed),
    budget: summary.overall.budget,
    categories: summary.categories.map((category) => ({
      name: category.name,
      current: category.spent,
      previous: previousSpentById.get(category.categoryId) ?? 0,
    })),
    currency,
    budgetsHref: `/budgets?month=${month}`,
  });
  const breakdown = buildCategoryBreakdown(
    summary.categories.map((category) => ({
      id: category.categoryId,
      name: category.name,
      spent: category.spent,
    })),
  );

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={
          <>
            Welcome, {session.user.name ?? session.user.email}. Here is{" "}
            {formatMonth(month)}
            {isCurrentMonth ? " so far." : "."}
          </>
        }
        actions={
          <>
            <MonthPicker
              basePath="/dashboard"
              month={month}
              currentMonth={nowMonth}
            />
            {addExpenseAction}
          </>
        }
      />

      <div className="flex flex-col gap-4 md:gap-5">
        <BudgetAlerts month={month} summary={summary} currency={currency} showManageLink />
        <SummaryCards
          month={month}
          isCurrentMonth={isCurrentMonth}
          overall={summary.overall}
          safe={safe}
          currency={currency}
        />

        <Insights insights={insights} label={formatMonth(month)} />

        {/* The main picture (where it goes) takes the wider column; the
            actionable budget list sits beside it. */}
        <div className="grid gap-4 md:gap-5 lg:grid-cols-5">
          <section
            aria-labelledby="category-chart"
            className={`${card} flex flex-col p-5 lg:col-span-3`}
          >
            <h2
              id="category-chart"
              className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            >
              Spending by category
            </h2>
            <p className="mt-0.5 mb-2 text-xs text-zinc-600 dark:text-zinc-400">
              {formatMonth(month)}
            </p>
            {breakdown.rows.length > 0 ? (
              <CategoryChart
                monthLabel={formatMonth(month)}
                breakdown={breakdown}
                looks={looks}
                currency={currency}
              />
            ) : (
              <EmptyState icon={PieChart} testId="chart-empty">
                No spending recorded for {formatMonth(month)} yet.
              </EmptyState>
            )}
          </section>

          <BudgetStatus
            month={month}
            summary={summary}
            currency={currency}
            looks={looks}
            className="lg:col-span-2"
          />
        </div>

        <div className="grid gap-4 md:gap-5 lg:grid-cols-5">
          {/* Secondary: the latest entries, beside the longer-term trend. */}
          <section
            aria-labelledby="trend-chart"
            className={`${card} flex flex-col p-5 lg:col-span-3`}
          >
            <h2
              id="trend-chart"
              className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            >
              Monthly spending
            </h2>
            <p className="mt-0.5 mb-2 text-xs text-zinc-600 dark:text-zinc-400">
              Last {trend.points.length} months
            </p>
            {trend.empty ? (
              <EmptyState icon={TrendingUp} testId="trend-empty">
                No spending in the last {trend.points.length} months yet.
              </EmptyState>
            ) : (
              <TrendChart trend={trend} currency={currency} />
            )}
          </section>
          <RecentExpenses
            className="lg:col-span-2"
            id="recent-expenses"
            title={isCurrentMonth ? "Recent expenses" : `Expenses in ${formatMonth(month)}`}
            items={recent}
            looks={looks}
            currency={currency}
            emptyText={
              isCurrentMonth
                ? "No expenses yet. Add your first one to start tracking."
                : `No expenses recorded in ${formatMonth(month)}.`
            }
            footerHref={`/expenses?month=${month}`}
            footerLabel="View all"
          />
        </div>
      </div>
    </>
  );
}
