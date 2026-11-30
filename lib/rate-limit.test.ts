import { describe, expect, it } from "vitest";
import { RULES, clientIp, limitKey, minutesUntil, tooManyMessage } from "@/lib/rate-limit";

describe("rules", () => {
  it("allows 5 wrong passwords for one email from one place in 15 minutes", () => {
    expect(RULES.loginPair).toMatchObject({ max: 5, windowMs: 15 * 60 * 1000 });
  });
  it("gives every rule its own scope, so counters never mix", () => {
    const scopes = Object.values(RULES).map((rule) => rule.scope);
    expect(new Set(scopes).size).toBe(scopes.length);
  });
  it("keeps the wider login limits above the narrow one", () => {
    expect(RULES.loginIp.max).toBeGreaterThan(RULES.loginPair.max);
    expect(RULES.loginEmail.max).toBeGreaterThan(RULES.loginPair.max);
  });
  it("keeps all daily email well under Gmail's 500", () => {
    expect(RULES.welcomeMail.max + RULES.resetMail.max).toBeLessThan(500);
  });
});

describe("limitKey", () => {
  it("never contains the email or address itself", () => {
    const key = limitKey(RULES.loginPair, "someone@example.com", "203.0.113.9");
    expect(key).toMatch(/^login-pair:[0-9a-f]{64}$/);
    expect(key).not.toContain("someone");
    expect(key).not.toContain("203.0.113.9");
  });
  it("ignores the case of an email, so capitals do not buy extra tries", () => {
    expect(limitKey(RULES.loginEmail, "A@Example.com")).toBe(limitKey(RULES.loginEmail, "a@example.com"));
  });
  it("differs by rule and by value", () => {
    expect(limitKey(RULES.loginIp, "x")).not.toBe(limitKey(RULES.signUpIp, "x"));
    expect(limitKey(RULES.loginIp, "x")).not.toBe(limitKey(RULES.loginIp, "y"));
  });
});

describe("clientIp", () => {
  const ip = (headers: Record<string, string>) => clientIp(new Headers(headers));
  it("prefers x-real-ip", () => {
    expect(ip({ "x-real-ip": "198.51.100.1", "x-forwarded-for": "203.0.113.2" })).toBe("198.51.100.1");
  });
  it("takes the first address of x-forwarded-for", () => {
    expect(ip({ "x-forwarded-for": "203.0.113.2, 10.0.0.1" })).toBe("203.0.113.2");
  });
  it("falls back to one shared name when there is nothing", () => {
    expect(ip({})).toBe("unknown");
  });
  it("is capped in length", () => {
    expect(ip({ "x-real-ip": "9".repeat(500) })).toHaveLength(64);
  });
});

describe("waiting time", () => {
  const now = new Date("2026-11-30T10:00:00Z");
  const later = (ms: number) => new Date(now.getTime() + ms);
  it("rounds up to whole minutes and never says zero", () => {
    expect(minutesUntil(later(15 * 60_000), now)).toBe(15);
    expect(minutesUntil(later(61_000), now)).toBe(2);
    expect(minutesUntil(later(500), now)).toBe(1);
    expect(minutesUntil(later(-500), now)).toBe(1);
  });
  it("reads naturally", () => {
    expect(tooManyMessage(1)).toBe("Too many attempts. Please try again in 1 minute.");
    expect(tooManyMessage(12)).toBe("Too many attempts. Please try again in 12 minutes.");
  });
});
