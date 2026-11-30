"use client";

import { useActionState } from "react";
import { deleteAccount, type DeleteAccountState } from "@/app/(app)/settings/delete-account-actions";
import { FieldError, fieldA11y, useFocusFirstError } from "@/components/ui/field-error";
import { button, input, label } from "@/lib/ui";

const initialState: DeleteAccountState = { status: "idle" };

export function DeleteAccountForm() {
  const [state, formAction, pending] = useActionState(deleteAccount, initialState);
  const formRef = useFocusFirstError(state);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-4" noValidate>
      {state.status === "error" && state.message ? (
        <p
          role="alert"
          data-testid="delete-account-error"
          className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-800 ring-1 ring-red-200 dark:bg-red-950 dark:text-red-200 dark:ring-red-900"
        >
          {state.message}
        </p>
      ) : null}

      <div>
        <label htmlFor="confirmEmail" className={label}>
          Type your email address to confirm
        </label>
        <input
          id="confirmEmail" {...fieldA11y("confirmEmail", state.fieldErrors?.confirmEmail)}
          name="confirmEmail"
          type="email"
          autoComplete="off"
          required
          defaultValue={state.values?.confirmEmail}
          className={input}
        />
        <FieldError id="confirmEmail" errors={state.fieldErrors?.confirmEmail} />
      </div>

      <div>
        <label htmlFor="deletePassword" className={label}>
          Password
        </label>
        <input
          id="deletePassword" {...fieldA11y("deletePassword", state.fieldErrors?.password)}
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={input}
        />
        <FieldError id="deletePassword" errors={state.fieldErrors?.password} />
      </div>

      <button type="submit" disabled={pending} className={`${button("danger")} h-11 sm:self-start`}>
        {pending ? "Deleting..." : "Delete my account permanently"}
      </button>
    </form>
  );
}
