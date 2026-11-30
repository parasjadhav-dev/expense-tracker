import { describe, expect, it, vi } from "vitest";
import { isSessionCurrent } from "./session-version";

const stored = (version: number | null) => async () => version;

describe("isSessionCurrent", () => {
  it("accepts a token with the current version", async () => {
    expect(await isSessionCurrent({ sub: "u1", sessionVersion: 3 }, stored(3), vi.fn())).toBe(true);
  });

  it("rejects a token issued before the password changed", async () => {
    expect(await isSessionCurrent({ sub: "u1", sessionVersion: 2 }, stored(3), vi.fn())).toBe(false);
  });

  it("treats a token without a version as version 0", async () => {
    expect(await isSessionCurrent({ sub: "u1" }, stored(0), vi.fn())).toBe(true);
    expect(await isSessionCurrent({ sub: "u1" }, stored(1), vi.fn())).toBe(false);
  });

  it("rejects a token whose account is gone", async () => {
    expect(await isSessionCurrent({ sub: "u1", sessionVersion: 0 }, stored(null), vi.fn())).toBe(false);
  });

  it("rejects a token that names no user, without a lookup", async () => {
    const lookup = vi.fn(stored(0));
    expect(await isSessionCurrent({}, lookup, vi.fn())).toBe(false);
    expect(lookup).not.toHaveBeenCalled();
  });

  it("keeps the session when the database cannot be reached, and reports it", async () => {
    const failure = new Error("connection refused");
    const onError = vi.fn();
    const lookup = async () => {
      throw failure;
    };
    expect(await isSessionCurrent({ sub: "u1", sessionVersion: 0 }, lookup, onError)).toBe(true);
    expect(onError).toHaveBeenCalledWith(failure);
  });
});
