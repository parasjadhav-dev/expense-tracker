// Expense dates are plain calendar dates. A time zone decides what "today" and
// "this month" mean: each user's own (User.timeZone), or for accounts without one
// the app's default, set with APP_TIME_ZONE.
//
// Functions that need a zone require it, so none of them can quietly fall back to
// the server's idea of the date.

const DEFAULT_TIME_ZONE = "Asia/Kolkata";

// Browsers and Node still report some places by their old names.
const RENAMED: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Rangoon": "Asia/Yangon",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Europe/Kiev": "Europe/Kyiv",
  "America/Buenos_Aires": "America/Argentina/Buenos_Aires",
};

// A name Intl accepts, with its current spelling, or null.
export function parseTimeZone(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  // Offsets such as "+05:30" are accepted by Intl but are not places: they would
  // not follow daylight saving.
  if (!trimmed || trimmed.length > 64 || !/^[A-Za-z]/.test(trimmed)) return null;
  try {
    const resolved = new Intl.DateTimeFormat("en-US", { timeZone: trimmed }).resolvedOptions().timeZone;
    return RENAMED[resolved] ?? resolved;
  } catch {
    return null;
  }
}

// The zone for accounts that have not got one.
export function appTimeZone(): string {
  const configured = process.env.APP_TIME_ZONE?.trim();
  if (!configured) return DEFAULT_TIME_ZONE;
  const zone = parseTimeZone(configured);
  if (!zone) {
    throw new Error(
      `APP_TIME_ZONE "${configured}" is not a valid IANA time zone, for example "Asia/Kolkata".`,
    );
  }
  return zone;
}

// A stored value (possibly empty, possibly junk) to the zone to use.
export function toTimeZone(stored: string | null | undefined): string {
  return parseTimeZone(stored) ?? appTimeZone();
}

// "YYYY-MM-DD" for the given instant in a time zone.
export function todayIn(timeZone: string, now: Date = new Date()): string {
  // The en-CA locale formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

// "GMT+5:30" for Asia/Kolkata. Depends on the date because of daylight saving.
export function offsetLabel(timeZone: string, now: Date = new Date()): string {
  return (
    new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" })
      .formatToParts(now)
      .find((part) => part.type === "timeZoneName")?.value ?? "GMT"
  );
}

// Every zone offered in the settings list, with current names. `include` keeps a
// stored zone in the list even if this server does not list it.
export function listTimeZones(include?: string): string[] {
  const zones = new Set(Intl.supportedValuesOf("timeZone").map((zone) => RENAMED[zone] ?? zone));
  zones.add("UTC");
  if (include) zones.add(include);
  return [...zones].sort();
}
