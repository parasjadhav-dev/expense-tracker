import Link from "next/link";
import { Suspense, type ReactNode } from "react";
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

// One page, split into tabs by ?tab= so each can be linked to and reloaded.
const TABS = [
  { id: "general", label: "General" },
  { id: "categories", label: "Categories" },
  { id: "security", label: "Security" },
  { id: "data", label: "Data" },
] as const;

type Tab = (typeof TABS)[number]["id"];
type SearchParams = Promise<{ tab?: string | string[] }>;

export default function SettingsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main id="main-content" tabIndex={-1} className="outline-none px-4 py-6 md:px-8 md:py-8">
      <div className="mx-auto w-full max-w-2xl">
        <PageHeader title="Account" description="Your details, preferences and data." />
        <Suspense
          fallback={
            <div className="flex flex-col gap-4">
              <Skeleton className="h-11 rounded-lg" />
              <Skeleton className="h-48 rounded-2xl" />
              <Skeleton className="h-56 rounded-2xl" />
            </div>
          }
        >
          <SettingsContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

// Session is read at request time, scoped to the signed-in user.
async function SettingsContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/settings");
  const userId = session.user.id;
  const requested = (await searchParams).tab;
  const tab: Tab = TABS.find((t) => t.id === requested)?.id ?? "general";

  return (
    <>
      <nav
        aria-label="Account sections"
        className="mb-4 grid grid-cols-4 border-b border-zinc-200 dark:border-zinc-800 sm:flex sm:gap-2 md:mb-5"
      >
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.id === "general" ? "/settings" : `/settings?tab=${t.id}`}
            aria-current={t.id === tab ? "page" : undefined}
            className={`-mb-px flex h-11 items-center justify-center border-b-2 text-sm font-medium transition-colors focus-visible:rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e]/50 sm:px-4 ${
              t.id === tab
                ? "border-[#0f766e] text-[#0f766e] dark:border-[#5eead4] dark:text-[#5eead4]"
                : "border-transparent text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <div className="flex flex-col gap-4 md:gap-5">
        {tab === "general" ? (
          <GeneralTab userId={userId} name={session.user.name} email={session.user.email} />
        ) : null}
        {tab === "categories" ? <CategoriesTab userId={userId} /> : null}
        {tab === "security" ? <SecurityTab /> : null}
        {tab === "data" ? <DataTab /> : null}
      </div>
    </>
  );
}

function Section({
  id,
  title,
  description,
  danger = false,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`${card} p-5 sm:p-6`} aria-labelledby={id}>
      <h2
        id={id}
        className={`text-base font-semibold tracking-tight ${
          danger ? "text-red-700 dark:text-red-400" : "text-zinc-950 dark:text-zinc-50"
        }`}
      >
        {title}
      </h2>
      {description ? (
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{description}</p>
      ) : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

async function GeneralTab({
  userId,
  name,
  email,
}: {
  userId: string;
  name?: string | null;
  email?: string | null;
}) {
  const { currency, timeZone } = await getUserPreferences(userId);
  // An amount of theirs for the "not converted" warning, or null when there is
  // nothing yet that a new symbol could relabel.
  const latest = { where: { userId }, select: { amount: true } } as const;
  const [expense, budget, recurring] = await Promise.all([
    db.expense.findFirst({ ...latest, orderBy: { createdAt: "desc" } }),
    db.budget.findFirst({ ...latest, orderBy: { month: "desc" } }),
    db.recurringExpense.findFirst({ ...latest, orderBy: { createdAt: "desc" } }),
  ]);
  const exampleAmount = (expense ?? budget ?? recurring)?.amount ?? null;
  const zoneOptions = listTimeZones(timeZone).map((zone) => ({
    value: zone,
    label: `${zone.replaceAll("_", " ")} (${offsetLabel(zone)})`,
  }));

  return (
    <>
      <Section id="account-details" title="Your account">
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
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
      </Section>

      <Section id="currency-heading" title="Currency">
        <CurrencyForm currency={currency} exampleAmount={exampleAmount} />
      </Section>

      <Section id="time-zone-heading" title="Time zone">
        <TimeZoneForm timeZone={timeZone} options={zoneOptions} />
      </Section>
    </>
  );
}

async function CategoriesTab({ userId }: { userId: string }) {
  const rows = await db.category.findMany({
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
  const categories = rows.map((row) => ({
    id: row.id,
    name: row.name,
    ...resolveLook(row.name, row),
    expenses: row._count.expenses,
    recurring: row._count.recurring,
  }));

  return (
    <Section
      id="categories-heading"
      title="Categories"
      description="Renaming keeps a category's expenses. Deleting one moves them to a category you choose."
    >
      <CategoryManager categories={categories} />
    </Section>
  );
}

function SecurityTab() {
  return (
    <Section
      id="change-password"
      title="Change password"
      description="You stay logged in on this device. Every other device is signed out."
    >
      <ChangePasswordForm />
    </Section>
  );
}

function DataTab() {
  return (
    <>
      <Section
        id="your-data"
        title="Download my data"
        description="CSV holds your expenses, for a spreadsheet. JSON holds everything, including budgets, recurring items and categories."
      >
        {/* Plain links: these are file downloads, not pages to navigate to. */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <a href="/api/export?format=csv" download className={button("secondary")}>
            Download CSV
          </a>
          <a href="/api/export?format=json" download className={button("secondary")}>
            Download JSON
          </a>
        </div>
      </Section>

      <Section
        id="delete-account"
        title="Delete account"
        description="Removes your account and every expense, budget, recurring item and category. This cannot be undone, so download your data first if you want a copy."
        danger
      >
        <DeleteAccountForm />
      </Section>
    </>
  );
}
