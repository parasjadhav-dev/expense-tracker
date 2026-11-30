"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { SAVE_FAILED_MESSAGE, logActionError } from "@/lib/action-errors";
import { parseTimeZone, todayIn } from "@/lib/time";
import { formatDay } from "@/lib/format";

export type TimeZoneState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export async function updateTimeZone(
  _prevState: TimeZoneState,
  formData: FormData,
): Promise<TimeZoneState> {
  // Checked here, not only in proxy.ts: server actions are POST requests that
  // proxy matchers can miss.
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { status: "error", message: "Your session has ended. Please log in again." };

  const value = formData.get("timeZone");
  const timeZone = parseTimeZone(typeof value === "string" ? value : "");
  if (!timeZone) return { status: "error", message: "Choose a time zone from the list." };

  try {
    await db.user.update({ where: { id: userId }, data: { timeZone } });
  } catch (error) {
    logActionError("updateTimeZone", error);
    return { status: "error", message: SAVE_FAILED_MESSAGE };
  }

  // "Today" and "this month" appear all over the app.
  revalidatePath("/", "layout");

  return {
    status: "success",
    message: `Time zone saved. Today there is ${formatDay(new Date(`${todayIn(timeZone)}T00:00:00.000Z`))}.`,
  };
}
