import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { safeCallbackUrl } from "@/lib/redirect";
import { link } from "@/lib/ui";
import { LoginForm } from "./login-form";

export const metadata = {
  title: "Log in | Expense Tracker",
};

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; deleted?: string }>;
}) {
  return (
    <AuthShell
      title="Welcome back"
      description="Log in to see your budgets and spending."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href="/sign-up" className={link}>
            Create account
          </Link>
        </>
      }
    >
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <Skeleton className="h-[72px]" />
            <Skeleton className="h-[72px]" />
            <Skeleton className="mt-2 h-11" />
          </div>
        }
      >
        <LoginFormWithParams searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function LoginFormWithParams({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; deleted?: string }>;
}) {
  const { callbackUrl, deleted } = await searchParams;
  return (
    <>
      {deleted ? (
        <p
          role="status"
          className="mb-4 rounded-lg bg-green-50 px-3 py-2.5 text-sm text-green-800 ring-1 ring-green-200 dark:bg-green-950 dark:text-green-300 dark:ring-green-900"
        >
          Your account and its data have been deleted.
        </p>
      ) : null}
      <LoginForm callbackUrl={safeCallbackUrl(callbackUrl)} />
    </>
  );
}
