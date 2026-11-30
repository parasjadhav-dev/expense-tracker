import { afterEach, describe, expect, it, vi } from "vitest";
import { appUrl } from "@/lib/app-url";

const vercel = { VERCEL: "1", VERCEL_PROJECT_PRODUCTION_URL: "spendly.example.app" };

afterEach(() => vi.restoreAllMocks());

describe("appUrl", () => {
  it("uses AUTH_URL when it is a public address", () => {
    expect(appUrl({ ...vercel, AUTH_URL: "https://money.example.com" })).toBe("https://money.example.com");
  });
  it("keeps only the origin, without a path or trailing slash", () => {
    expect(appUrl({ AUTH_URL: "https://money.example.com/api/auth/" })).toBe("https://money.example.com");
  });
  it("uses localhost when developing", () => {
    expect(appUrl({ AUTH_URL: "http://localhost:3400" })).toBe("http://localhost:3400");
    expect(appUrl({})).toBe("http://localhost:3000");
  });
  it("never emails a localhost link from Vercel", () => {
    for (const AUTH_URL of [undefined, "", "http://localhost:3000", "http://127.0.0.1:3000", "not a url"]) {
      expect(appUrl({ ...vercel, AUTH_URL }), String(AUTH_URL)).toBe("https://spendly.example.app");
    }
  });
  it("ignores an address that is not a web address", () => {
    expect(appUrl({ AUTH_URL: "javascript:alert(1)" })).toBe("http://localhost:3000");
  });
  it("logs when Vercel has no public address to offer", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(appUrl({ VERCEL: "1" })).toBe("http://localhost:3000");
    expect(error).toHaveBeenCalledOnce();
  });
});
