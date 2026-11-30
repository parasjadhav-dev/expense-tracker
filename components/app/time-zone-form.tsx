"use client";

import { useActionState, useRef, useSyncExternalStore } from "react";
import { CheckCircle2 } from "lucide-react";
import { updateTimeZone, type TimeZoneState } from "@/app/(app)/settings/time-zone-actions";
import { parseTimeZone } from "@/lib/time";
import { button, input, label } from "@/lib/ui";

const initialState: TimeZoneState = { status: "idle" };

// The browser's own zone. Empty on the server, where there is no browser.
const subscribe = () => () => {};
const deviceZone = () => parseTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone) ?? "";

export function TimeZoneForm({
  timeZone,
  options,
}: {
  timeZone: string;
  // Labelled on the server, so server and browser render the same text.
  options: { value: string; label: string }[];
}) {
  const [state, formAction, pending] = useActionState(updateTimeZone, initialState);
  const selectRef = useRef<HTMLSelectElement>(null);
  const device = useSyncExternalStore(subscribe, deviceZone, () => "");
  const offerDevice =
    device !== "" && device !== timeZone && options.some((option) => option.value === device);

  return (
    // New key when the saved zone changes, so the select shows it after React
    // resets the form.
    <form key={timeZone} action={formAction} className="flex flex-col gap-4" noValidate>
      {state.status === "success" && state.message ? (
        <p
          role="status"
          data-testid="time-zone-success"
          className="flex items-start gap-2 rounded-lg bg-green-50 px-3 py-2.5 text-sm text-green-800 ring-1 ring-green-200 dark:bg-green-950 dark:text-green-300 dark:ring-green-900"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {state.message}
        </p>
      ) : null}
      {state.status === "error" && state.message ? (
        <p
          role="alert"
          data-testid="time-zone-error"
          className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-800 ring-1 ring-red-200 dark:bg-red-950 dark:text-red-200 dark:ring-red-900"
        >
          {state.message}
        </p>
      ) : null}

      <div>
        <label htmlFor="timeZone" className={`${label} sr-only`}>
          Time zone
        </label>
        <select
          ref={selectRef}
          id="timeZone"
          name="timeZone"
          defaultValue={timeZone}
          className={`${input} h-10`}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
          Decides what &ldquo;today&rdquo; and &ldquo;this month&rdquo; mean for
          you, including when recurring expenses are added. Dates you have already
          entered do not change.
        </p>
      </div>

      {offerDevice ? (
        <button
          type="button"
          onClick={() => {
            if (selectRef.current) selectRef.current.value = device;
          }}
          className={`${button("secondary")} sm:self-start`}
        >
          Use this device&apos;s: {device.replaceAll("_", " ")}
        </button>
      ) : null}

      <button type="submit" disabled={pending} className={`${button("primary")} h-11 sm:self-start`}>
        {pending ? "Saving..." : "Save time zone"}
      </button>
    </form>
  );
}
