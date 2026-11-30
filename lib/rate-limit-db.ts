import { db } from "@/lib/db";
import { logActionError } from "@/lib/action-errors";
import { limitKey, minutesUntil, type Rule } from "@/lib/rate-limit";

export type LimitResult = { allowed: true } | { allowed: false; minutes: number };

// Counts one attempt and says whether it is within the rule. A fixed window: the
// first attempt starts it, and it starts again once it has passed.
//
// The insert-or-increment is a single statement, so requests sent in parallel
// cannot all slip in under the limit.
//
// If the counter cannot be read or written, the attempt is allowed and the error
// logged: a fault in the limiter should not lock everybody out.
export async function consume(rule: Rule, ...parts: string[]): Promise<LimitResult> {
  const key = limitKey(rule, ...parts);
  const now = new Date();
  const resetAt = new Date(now.getTime() + rule.windowMs);

  try {
    const [row] = await db.$queryRaw<{ count: number; resetAt: Date }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt")
      VALUES (${key}, 1, ${resetAt})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimit"."resetAt" <= ${now} THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" <= ${now} THEN ${resetAt} ELSE "RateLimit"."resetAt" END
      RETURNING "count", "resetAt"
    `;

    // Now and then, throw away counters whose window has long passed.
    if (Math.random() < 0.02) {
      await db.rateLimit.deleteMany({ where: { resetAt: { lt: now } } });
    }

    return row.count <= rule.max
      ? { allowed: true }
      : { allowed: false, minutes: minutesUntil(row.resetAt, now) };
  } catch (error) {
    logActionError(`rateLimit:${rule.scope}`, error);
    return { allowed: true };
  }
}

// Forgets a counter, for example after the right password was given.
export async function clearLimit(rule: Rule, ...parts: string[]): Promise<void> {
  try {
    await db.rateLimit.deleteMany({ where: { key: limitKey(rule, ...parts) } });
  } catch (error) {
    logActionError(`rateLimit:${rule.scope}`, error);
  }
}

// Gives one attempt back, so successful logins do not use up a shared allowance
// (a family or an office behind one address).
export async function refund(rule: Rule, ...parts: string[]): Promise<void> {
  try {
    await db.rateLimit.updateMany({
      where: { key: limitKey(rule, ...parts), count: { gt: 0 } },
      data: { count: { decrement: 1 } },
    });
  } catch (error) {
    logActionError(`rateLimit:${rule.scope}`, error);
  }
}
