import { describe, expect, it } from "vitest";
import { RESET_PAGE_HEADERS, contentSecurityPolicy, securityHeaders } from "@/lib/security-headers";

const directive = (policy: string, name: string) =>
  policy.split("; ").find((part) => part.startsWith(`${name} `))?.slice(name.length + 1);

describe("content security policy", () => {
  const policy = contentSecurityPolicy({ dev: false });

  it("only allows the app's own origin by default", () => {
    expect(directive(policy, "default-src")).toBe("'self'");
  });
  it("names no other website anywhere", () => {
    expect(policy).not.toMatch(/https?:|\*/);
  });
  it("forbids framing, plugins and a changed base address", () => {
    expect(directive(policy, "frame-ancestors")).toBe("'none'");
    expect(directive(policy, "object-src")).toBe("'none'");
    expect(directive(policy, "base-uri")).toBe("'self'");
    expect(directive(policy, "form-action")).toBe("'self'");
  });
  it("allows eval only in development", () => {
    expect(policy).not.toContain("unsafe-eval");
    expect(contentSecurityPolicy({ dev: true })).toContain("'unsafe-eval'");
  });
});

describe("security headers", () => {
  const headers = Object.fromEntries(securityHeaders({ dev: false }).map((h) => [h.key, h.value]));

  it("sends the headers scanners and browsers expect", () => {
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["Cross-Origin-Opener-Policy"]).toBe("same-origin");
    expect(headers["Content-Security-Policy"]).toBeTruthy();
    expect(headers["Strict-Transport-Security"]).toMatch(/max-age=\d{8}/);
    expect(headers["Permissions-Policy"]).toContain("camera=()");
  });
  it("keeps the reset link's token from leaving the site", () => {
    expect(RESET_PAGE_HEADERS).toEqual([{ key: "Referrer-Policy", value: "same-origin" }]);
  });
});
