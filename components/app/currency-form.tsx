"use client";

import { fieldA11y, useFocusFirstError } from "@/components/ui/field-error";
import { useToastAction } from "@/components/ui/toast";
import { useActionState, useRef, useState, type FormEvent } from "react";
import { updateCurrency, type CurrencyState } from "@/app/(app)/settings/currency-actions";
import {
  CURRENCY_CODES,
  CURRENCY_INFO,
  currencySymbol,
  toCurrencyCode,
  type CurrencyCode,
} from "@/lib/currency";
import { formatPaise } from "@/lib/money";
import { button, input, label } from "@/lib/ui";

const initialState: CurrencyState = { status: "idle" };

export function CurrencyForm({
  currency,
  exampleAmount,
}: {
  currency: CurrencyCode;
  // One of the user's amounts, or null when they have none yet.
  exampleAmount: number | null;
}) {
  const [state, formAction, pending] = useActionState(useToastAction(updateCurrency), initialState);
  const formRef = useFocusFirstError(state);
  const problem = state.status === "error" && state.message ? state.message : undefined;

  const dialogRef = useRef<HTMLDialogElement>(null);
  const confirmed = useRef(false);
  // The currency waiting for a yes in the dialog.
  const [next, setNext] = useState<CurrencyCode>(currency);

  // Switching only relabels amounts, so someone who has any is asked first.
  function askFirst(event: FormEvent<HTMLFormElement>) {
    if (confirmed.current) {
      confirmed.current = false;
      return;
    }
    const chosen = toCurrencyCode(new FormData(event.currentTarget).get("currency"));
    if (exampleAmount === null || chosen === currency) return;
    event.preventDefault();
    setNext(chosen);
    dialogRef.current?.showModal();
  }

  function confirm() {
    confirmed.current = true;
    dialogRef.current?.close("confirmed");
    formRef.current?.requestSubmit();
  }

  // Cancel, Escape and a click outside all put the saved currency back.
  function onDialogClose() {
    if (dialogRef.current?.returnValue !== "confirmed") formRef.current?.reset();
    if (dialogRef.current) dialogRef.current.returnValue = "";
  }

  return (
    <>
      {/* New key when the saved currency changes, so the select shows it after
          React resets the form. */}
      <form
        ref={formRef}
        key={currency}
        action={formAction}
        onSubmit={askFirst}
        className="flex flex-col gap-4"
        noValidate
      >
        {state.status === "error" && state.message ? (
          <p
            id="currency-error"
            role="alert"
            data-testid="currency-error"
            className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-800 ring-1 ring-red-200 dark:bg-red-950 dark:text-red-200 dark:ring-red-900"
          >
            {state.message}
          </p>
        ) : null}

        <div>
          <label htmlFor="currency" className={`${label} sr-only`}>
            Currency
          </label>
          <select
            id="currency"
            {...fieldA11y("currency", problem, "currency-hint")}
            name="currency"
            defaultValue={currency}
            className={`${input} h-10`}
          >
            {CURRENCY_CODES.map((code) => (
              <option key={code} value={code}>
                {code} · {CURRENCY_INFO[code].name} ({currencySymbol(code)})
              </option>
            ))}
          </select>
          <p id="currency-hint" className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
            Now showing amounts like {formatPaise(123456, currency)}. Changing this
            only changes the symbol and number format. Amounts you have already
            entered are not converted.
          </p>
        </div>

        <button
          type="submit"
          disabled={pending}
          className={`${button("primary")} h-11 sm:self-start`}
        >
          {pending ? "Saving..." : "Save currency"}
        </button>
      </form>

      {/* m-auto: Tailwind's reset removes the margin that centers a modal dialog. */}
      <dialog
        ref={dialogRef}
        aria-labelledby="currency-confirm-title"
        aria-describedby="currency-confirm-text"
        onClose={onDialogClose}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="m-auto w-[min(92vw,26rem)] rounded-2xl bg-white p-0 text-zinc-950 shadow-2xl backdrop:bg-zinc-950/50 backdrop:backdrop-blur-[2px] dark:bg-zinc-900 dark:text-zinc-50"
      >
        <div className="p-6">
          <h2 id="currency-confirm-title" className="text-lg font-semibold tracking-tight">
            Switch to {CURRENCY_INFO[next].name}?
          </h2>
          <div id="currency-confirm-text" className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            <p>
              <strong className="font-semibold text-zinc-950 dark:text-zinc-50">
                Your amounts will not be converted.
              </strong>{" "}
              Only the symbol and number format change.
            </p>
            {exampleAmount !== null ? (
              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2.5 text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:ring-amber-900">
                For example, {formatPaise(exampleAmount, currency)} will be shown as{" "}
                {formatPaise(exampleAmount, next)}.
              </p>
            ) : null}
          </div>
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              autoFocus
              onClick={() => dialogRef.current?.close()}
              className={button("secondary")}
            >
              Keep {currency}
            </button>
            <button type="button" onClick={confirm} className={button("primary")}>
              Switch to {next}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
