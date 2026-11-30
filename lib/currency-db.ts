import { cache } from "react";
import { logActionError } from "@/lib/action-errors";
import { db } from "@/lib/db";
import { toCurrencyCode, type CurrencyCode } from "@/lib/currency";
import { appTimeZone, toTimeZone } from "@/lib/time";

// The signed-in user's display preferences. Cached for the length of one request,
// so a page and its components can all ask without extra queries.
export const getUserPreferences = cache(async (userId: string) => {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { currency: true, timeZone: true },
  });
  return {
    currency: toCurrencyCode(user?.currency),
    timeZone: toTimeZone(user?.timeZone),
  };
});

export async function getUserCurrency(userId: string): Promise<CurrencyCode> {
  return (await getUserPreferences(userId)).currency;
}

// Used before a form is validated. If the lookup fails, the default zone is used
// and the save that follows reports the outage itself.
export async function getUserTimeZone(userId: string): Promise<string> {
  try {
    return (await getUserPreferences(userId)).timeZone;
  } catch (error) {
    logActionError("getUserTimeZone", error);
    return appTimeZone();
  }
}
