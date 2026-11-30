"use client";

import { FieldError, fieldA11y, useFocusFirstError } from "@/components/ui/field-error";
import Link from "next/link";
import { useActionState, useSyncExternalStore } from "react";
import { CheckCircle2 } from "lucide-react";
import { button, input, label } from "@/lib/ui";
import { signUp, type SignUpState } from "./actions";

const initialState: SignUpState = { status: "idle" };

// The browser's time zone, sent with the form so a new account starts on the
// right calendar. Empty on the server and without JavaScript.
const subscribe = () => () => {};
const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";

export function SignUpForm() {
  const [state, formAction, pending] = useActionState(signUp, initialState);
  const formRef = useFocusFirstError(state);
  const timeZone = useSyncExternalStore(subscribe, deviceZone, () => "");

  if (state.status === "success") {
    return (
      <div className="flex flex-col items-start gap-4">
        <p
          role="status"
          className="flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2.5 text-sm text-green-800 ring-1 ring-green-200 dark:bg-green-950 dark:text-green-300 dark:ring-green-900"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          {state.message}
        </p>
        <Link href="/login" className={`${button("primary")} h-11 w-full`}>
          Log in
        </Link>
      </div>
    );
  }

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="timeZone" value={timeZone} readOnly />
      {state.status === "error" && state.message ? (
        <p
          role="alert"
          className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-800 ring-1 ring-red-200 dark:bg-red-950 dark:text-red-200 dark:ring-red-900"
        >
          {state.message}
        </p>
      ) : null}

      <div>
        <label htmlFor="name" className={label}>
          Name <span className="font-normal text-zinc-600 dark:text-zinc-400">(optional)</span>
        </label>
        <input
          id="name" {...fieldA11y("name", state.fieldErrors?.name)}
          name="name"
          type="text"
          autoComplete="name"
          placeholder="Your name"
          defaultValue={state.values?.name}
          className={input}
        />
        <FieldError id="name" errors={state.fieldErrors?.name} />
      </div>

      <div>
        <label htmlFor="email" className={label}>
          Email
        </label>
        <input
          id="email" {...fieldA11y("email", state.fieldErrors?.email)}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          defaultValue={state.values?.email}
          className={input}
        />
        <FieldError id="email" errors={state.fieldErrors?.email} />
      </div>

      <div>
        <label htmlFor="password" className={label}>
          Password{" "}
          <span className="font-normal text-zinc-600 dark:text-zinc-400">(at least 8 characters)</span>
        </label>
        <input
          id="password" {...fieldA11y("password", state.fieldErrors?.password)}
          name="password"
          type="password"
          autoComplete="new-password"
          required
          className={input}
        />
        <FieldError id="password" errors={state.fieldErrors?.password} />
      </div>

      <button
        type="submit"
        disabled={pending}
        className={`${button("primary")} mt-2 h-11`}
      >
        {pending ? "Creating account..." : "Create account"}
      </button>
    </form>
  );
}

