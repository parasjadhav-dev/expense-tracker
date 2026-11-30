// The public address of the app, for links in emails.
//
// It is never taken from the incoming request's Host header: someone could send a
// forged one with another person's email address and have a real reset link
// point at their own site.

const LOCAL_URL = "http://localhost:3000";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "[::1]"]);

// The origin of a URL ("https://app.example.com"), or null if it is not a web address.
function parse(value: string | undefined): URL | null {
  try {
    const url = new URL((value ?? "").trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export function appUrl(env: Record<string, string | undefined> = process.env): string {
  const configured = parse(env.AUTH_URL);
  const onVercel = Boolean(env.VERCEL);

  // On Vercel a localhost AUTH_URL can only be a copied local setting.
  if (configured && !(onVercel && LOCAL_HOSTS.has(configured.hostname))) {
    return configured.origin;
  }
  // Set by Vercel itself: the project's production domain, without "https://".
  if (onVercel && env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (onVercel) {
    console.error("[appUrl] AUTH_URL is not set to the public address; email links will not work.");
  }
  return LOCAL_URL;
}
