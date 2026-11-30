import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { resolveLook } from "@/lib/category-style";
import { CategoryManager } from "@/components/app/category-manager";
import { ChangePasswordForm } from "@/components/app/change-password-form";
import { CurrencyForm } from "@/components/app/currency-form";
import { DeleteAccountForm } from "@/components/app/delete-account-form";
import { TimeZoneForm } from "@/components/app/time-zone-form";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { auth } from "@/lib/auth";
import { getUserPreferences } from "@/lib/currency-db";
import { listTimeZones, offsetLabel } from "@/lib/time";
import { db } from "@/lib/db";
import { button, card } from "@/lib/ui";

export const metadata = {
  title: "Account | Expense Tracker",
};

export default function SettingsPage() {
  return (
    <main id="main-content" tabIndex={-1} className="outline-none px-4 py-6 md:px-8 md:py-8">
      <div className="mx-auto w-full max-w-6xl">
        <PageHeader
          title="Account"
          description="Your sign-in details, preferences, categories, password and data."
        />
        <Suspense
          fallback={
            <div className="grid gap-4 md:gap-5 lg:grid-cols-2">
              <Skeleton className="h-48 rounded-2xl" />
              <Skeleton className="h-[420px] rounded-2xl" />
            </div>
          }
        >
          <SettingsContent />
        </Suspense>
      </div>
    </main>
  );
}

// Session is read at request time, scoped to the signed-in user.
async function SettingsContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/settings");
  const { name, email } = session.user;
  const userId = session.user.id;
  const { currency, timeZone } = await getUserPreferences(userId);
  const zoneOptions = listTimeZones(timeZone).map((zone) => ({
    value: zone,
    label: `${zone.replaceAll("_", " ")} (${offsetLabel(zone)})`,
  }));
  const categoryRows = await db.category.findMany({
    where: { userId },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      color: true,
      icon: true,
      _count: { select: { expenses: true, recurring: true } },
    },
  });
  const categories = categoryRows.map((row) => ({
    id: row.id,
    name: row.name,
    ...resolveLook(row.name, row),
    expenses: row._count.expenses,
    recurring: row._count.recurring,
  }));

  return (
    <div className="grid items-start gap-4 md:gap-5 lg:grid-cols-2">
      <div className="flex flex-col gap-4 md:gap-5">
        <section className={`${card} p-6`} aria-labelledby="account-details">
          <h2
            id="account-details"
            className="mb-4 text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
          >
            Your account
          </h2>
          <dl className="flex flex-col gap-4 text-sm">
            <div>
              <dt className="text-zinc-600 dark:text-zinc-400">Name</dt>
              <dd className="mt-0.5 font-medium text-zinc-950 dark:text-zinc-50">
                {name || "Not set"}
              </dd>
            </div>
            <div>
              <dt className="text-zinc-600 dark:text-zinc-400">Email</dt>
              <dd
                className="mt-0.5 break-all font-medium text-zinc-950 dark:text-zinc-50"
                data-testid="account-email"
              >
                {email}
              </dd>
            </div>
          </dl>
        </section>

        <section className={`${card} p-6`} aria-labelledby="currency-heading">
          <h2
            id="currency-heading"
            className="mb-4 text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
          >
            Currency
          </h2>
          <CurrencyForm currency={currency} />
        </section>

        <section className={`${card} p-6`} aria-labelledby="time-zone-heading">
          <h2
            id="time-zone-heading"
            className="mb-4 text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
          >
            Time zone
          </h2>
          <TimeZoneForm timeZone={timeZone} options={zoneOptions} />
        </section>
      </div>

      <section className={`${card} p-6`} aria-labelledby="change-password">
        <h2
          id="change-password"
          className="mb-1 text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
        >
          Change password
        </h2>
        <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
          You stay logged in on this device. Every other device is signed out.
        </p>
        <ChangePasswordForm />
      </section>

      <section
        className={`${card} p-6 lg:col-span-2`}
        aria-labelledby="categories-heading"
      >
        <h2
          id="categories-heading"
          className="mb-1 text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
        >
          Categories
        </h2>
        <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
          Add your own, rename them, or delete the ones you do not use.
        </p>
        <CategoryManager categories={categories} />
      </section>

      <section className={`${card} p-6`} aria-labelledby="your-data">
        <h2
          id="your-data"
          className="mb-1 text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
        >
          Download my data
        </h2>
        <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
          CSV holds your expenses, for a spreadsheet. JSON holds everything,
          including budgets, recurring items and categories.
        </p>
        {/* Plain links: these are file downloads, not pages to navigate to. */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <a href="/api/export?format=csv" download className={button("secondary")}>
            Download CSV
          </a>
          <a href="/api/export?format=json" download className={button("secondary")}>
            Download JSON
          </a>
        </div>
      </section>

      <section className={`${card} p-6`} aria-labelledby="delete-account">
        <h2
          id="delete-account"
          className="mb-1 text-base font-semibold tracking-tight text-red-700 dark:text-red-400"
        >
          Delete account
        </h2>
        <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
          Removes your account and every expense, budget, recurring item and
          category. This cannot be undone, so download your data first if you
          want a copy.
        </p>
        <DeleteAccountForm />
      </section>
    </div>
  );
}
