// The security headers sent with every response (wired up in next.config.ts).
// Pure, so the policy is tested without starting a server.

// Everything the app loads comes from its own origin: the fonts are self-hosted
// by next/font, there are no third-party scripts, and no images from elsewhere.
//
// 'unsafe-inline' is needed for the inline scripts Next and the theme switch put
// in the page. The stricter alternative, a per-request nonce, cannot be used
// here: pages are partially prerendered, so their HTML exists before there is a
// request. If a third-party script, font or image is ever added, it has to be
// listed here or the browser will block it.
export function contentSecurityPolicy({ dev }: { dev: boolean }): string {
  const directives: Record<string, string> = {
    "default-src": "'self'",
    // React's development build uses eval for its error stacks.
    "script-src": `'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src": "'self' 'unsafe-inline'",
    "img-src": "'self' data: blob:",
    "font-src": "'self'",
    "connect-src": "'self'",
    "worker-src": "'self'",
    "manifest-src": "'self'",
    "object-src": "'none'",
    "base-uri": "'self'",
    "form-action": "'self'",
    // No other site may put this app in a frame (clickjacking).
    "frame-ancestors": "'none'",
  };
  return Object.entries(directives)
    .map(([name, value]) => `${name} ${value}`)
    .join("; ");
}

export function securityHeaders({ dev }: { dev: boolean }) {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy({ dev }) },
    // Browsers only act on this over HTTPS, so local development is unaffected.
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    // For older browsers that do not read frame-ancestors.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Features the app never uses.
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
}

// The reset page has a one-time token in its address, so it is never passed on
// to another site, not even as part of an origin.
export const RESET_PAGE_HEADERS = [{ key: "Referrer-Policy", value: "same-origin" }];
