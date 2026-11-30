import { createHash } from "node:crypto";

// The rules for how often something may be tried, and the small pure helpers
// around them. Counting happens in lib/rate-limit-db.ts.

export type Rule = { scope: string; max: number; windowMs: number };

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const RULES = {
  // Login: only 5 tries for one email from one place, so guessing is hopeless.
  // The wider limits catch one machine trying many accounts (per IP) and many
  // machines trying one account (per email).
  loginPair: { scope: "login-pair", max: 5, windowMs: 15 * MINUTE },
  loginIp: { scope: "login-ip", max: 30, windowMs: 15 * MINUTE },
  loginEmail: { scope: "login-email", max: 20, windowMs: 15 * MINUTE },
  signUpIp: { scope: "signup-ip", max: 5, windowMs: HOUR },
  forgotIp: { scope: "forgot-ip", max: 5, windowMs: HOUR },
  // Someone holding a logged-in browser must not be able to guess the password.
  changePassword: { scope: "change-password", max: 5, windowMs: 15 * MINUTE },
  deleteAccount: { scope: "delete-account", max: 5, windowMs: 15 * MINUTE },
  // Ceilings on all email the app sends, to stay well inside Gmail's daily
  // allowance whatever else happens. Reset mails get more room than welcomes.
  welcomeMail: { scope: "mail-welcome", max: 100, windowMs: DAY },
  resetMail: { scope: "mail-reset", max: 200, windowMs: DAY },
} satisfies Record<string, Rule>;

// Emails and IP addresses are hashed, so the counter table holds no personal data
// in readable form.
export function limitKey(rule: Rule, ...parts: string[]): string {
  const hash = createHash("sha256").update(parts.join("|").toLowerCase()).digest("hex");
  return `${rule.scope}:${hash}`;
}

// The visitor's address as reported by the host's proxy. Vercel sets both headers
// itself, replacing anything the browser sent. Behind a proxy that does not, these
// could be faked, which is why the per-email limits exist as well.
export function clientIp(headers: Headers): string {
  const real = headers.get("x-real-ip")?.trim();
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (real || forwarded || "unknown").slice(0, 64);
}

export function minutesUntil(resetAt: Date, now: Date): number {
  return Math.max(1, Math.ceil((resetAt.getTime() - now.getTime()) / MINUTE));
}

export function tooManyMessage(minutes: number): string {
  return `Too many attempts. Please try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
}
