import { afterEach, describe, expect, it } from "vitest";
import { daysLeftInMonth, safeToSpend } from "@/lib/budget";
import { currentMonth, resolveMonth } from "@/lib/expense-filters";
import {
  appTimeZone,
  listTimeZones,
  offsetLabel,
  parseTimeZone,
  todayIn,
  toTimeZone,
} from "@/lib/time";
import { expenseSchema } from "@/lib/validations/expense";

// "Today" and "this month" decide the days left and the safe-to-spend figure, so
// they are checked around midnight in several zones.

const original = process.env.APP_TIME_ZONE;
afterEach(() => {
  if (original === undefined) delete process.env.APP_TIME_ZONE;
  else process.env.APP_TIME_ZONE = original;
});

function inZone<T>(zone: string | undefined, run: () => T): T {
  if (zone === undefined) delete process.env.APP_TIME_ZONE;
  else process.env.APP_TIME_ZONE = zone;
  return run();
}

describe("today in the default zone", () => {
  it("defaults to Asia/Kolkata (UTC+5:30): the date rolls over at 18:30 UTC", () => {
    inZone(undefined, () => {
      expect(appTimeZone()).toBe("Asia/Kolkata");
      expect(todayIn(appTimeZone(), new Date("2026-11-30T18:29:59Z"))).toBe("2026-11-30");
      expect(todayIn(appTimeZone(), new Date("2026-11-30T18:30:00Z"))).toBe("2026-12-01");
    });
  });

  it("a UTC override rolls over at midnight UTC", () => {
    inZone("UTC", () => {
      expect(todayIn(appTimeZone(), new Date("2026-11-30T23:59:59Z"))).toBe("2026-11-30");
      expect(todayIn(appTimeZone(), new Date("2026-12-01T00:00:00Z"))).toBe("2026-12-01");
    });
  });

  it("America/Los_Angeles is UTC-8 in November", () => {
    inZone("America/Los_Angeles", () => {
      expect(todayIn(appTimeZone(), new Date("2026-12-01T07:59:59Z"))).toBe("2026-11-30");
      expect(todayIn(appTimeZone(), new Date("2026-12-01T08:00:00Z"))).toBe("2026-12-01");
    });
  });

  it("Pacific/Kiritimati is UTC+14, the furthest ahead", () => {
    inZone("Pacific/Kiritimati", () => {
      expect(todayIn(appTimeZone(), new Date("2026-11-30T10:00:00Z"))).toBe("2026-12-01");
    });
  });

  it("handles the daylight-saving change (New York, 8 March 2026)", () => {
    inZone("America/New_York", () => {
      expect(todayIn(appTimeZone(), new Date("2026-03-08T06:59:00Z"))).toBe("2026-03-08"); // 01:59 EST
      expect(todayIn(appTimeZone(), new Date("2026-03-08T07:01:00Z"))).toBe("2026-03-08"); // 03:01 EDT
      expect(todayIn(appTimeZone(), new Date("2026-03-09T03:59:00Z"))).toBe("2026-03-08"); // 23:59 EDT
      expect(todayIn(appTimeZone(), new Date("2026-03-09T04:00:00Z"))).toBe("2026-03-09");
    });
  });

  it("handles a leap day", () => {
    inZone(undefined, () => {
      expect(todayIn(appTimeZone(), new Date("2028-02-29T12:00:00Z"))).toBe("2028-02-29");
    });
  });

  it("a blank APP_TIME_ZONE falls back to the default", () => {
    inZone("   ", () => expect(appTimeZone()).toBe("Asia/Kolkata"));
    inZone("", () => {
      expect(todayIn(appTimeZone(), new Date("2026-11-09T12:00:00Z"))).toBe("2026-11-09");
    });
  });

  it("an invalid zone fails loudly with a clear message", () => {
    inZone("Mars/Olympus", () => {
      expect(() => todayIn(appTimeZone(), new Date())).toThrow(
        /APP_TIME_ZONE "Mars\/Olympus" is not a valid IANA time zone/,
      );
    });
  });
});

describe("currentMonth and resolveMonth follow the same zone", () => {
  const instant = new Date("2026-11-30T20:30:00Z"); // 02:00 on 1 December in India

  it("02:00 IST on 1 December is already December; in UTC it is still November", () => {
    inZone(undefined, () => expect(currentMonth(appTimeZone(), instant)).toBe("2026-12"));
    inZone("UTC", () => expect(currentMonth(appTimeZone(), instant)).toBe("2026-11"));
  });

  it("resolveMonth: no value means the current month, an empty value means all months", () => {
    inZone(undefined, () => {
      expect(resolveMonth(undefined, appTimeZone(), instant)).toBe("2026-12");
      expect(resolveMonth("", appTimeZone(), instant)).toBeNull();
      expect(resolveMonth("2026-05", appTimeZone(), instant)).toBe("2026-05");
      expect(resolveMonth("banana", appTimeZone(), instant)).toBe("2026-12");
    });
  });
});

describe("month rollover end to end", () => {
  it("just after midnight IST on 1 December, November is over and December is whole", () => {
    inZone(undefined, () => {
      const today = todayIn(appTimeZone(), new Date("2026-11-30T20:30:00Z"));
      expect(daysLeftInMonth("2026-11", today)).toBe(0);
      expect(safeToSpend({ budget: 100000, spent: 40000, daysLeft: 0 }).kind).toBe("month-ended");
      expect(safeToSpend({ budget: 3100000, spent: 0, daysLeft: daysLeftInMonth("2026-12", today) })).toMatchObject({
        kind: "ok",
        perDay: 100000,
      });
    });
  });

  it("on the last evening in India there is still 1 day left", () => {
    inZone(undefined, () => {
      const today = todayIn(appTimeZone(), new Date("2026-11-30T18:00:00Z")); // 23:30 IST
      expect(today).toBe("2026-11-30");
      expect(daysLeftInMonth("2026-11", today)).toBe(1);
    });
  });
});

describe("parseTimeZone", () => {
  it("accepts real places", () => {
    expect(parseTimeZone("America/New_York")).toBe("America/New_York");
    expect(parseTimeZone(" UTC ")).toBe("UTC");
  });
  it("gives old names their current spelling", () => {
    expect(parseTimeZone("Asia/Calcutta")).toBe("Asia/Kolkata");
    expect(parseTimeZone("Asia/Saigon")).toBe("Asia/Ho_Chi_Minh");
  });
  it("refuses everything else, including bare offsets", () => {
    for (const bad of [undefined, null, "", "Mars/Olympus", "+05:30", "'; drop table", "A".repeat(200)]) {
      expect(parseTimeZone(bad), String(bad)).toBeNull();
    }
  });
});

describe("a user's own zone", () => {
  it("falls back to the app default when empty or junk", () => {
    inZone(undefined, () => {
      expect(toTimeZone(null)).toBe("Asia/Kolkata");
      expect(toTimeZone("Nowhere/Town")).toBe("Asia/Kolkata");
      expect(toTimeZone("Europe/London")).toBe("Europe/London");
    });
  });
  it("gives two users different days and months at the same moment", () => {
    // 1 December in India, still 30 November in New York.
    const instant = new Date("2026-11-30T20:30:00Z");
    expect(todayIn("Asia/Kolkata", instant)).toBe("2026-12-01");
    expect(todayIn("America/New_York", instant)).toBe("2026-11-30");
    expect(currentMonth("Asia/Kolkata", instant)).toBe("2026-12");
    expect(currentMonth("America/New_York", instant)).toBe("2026-11");
    expect(resolveMonth(undefined, "America/New_York", instant)).toBe("2026-11");
  });
  it("decides which expense dates count as the future", () => {
    const check = (zone: string, date: string) =>
      expenseSchema(zone).safeParse({ amount: "10", categoryId: "c", date }).success;
    // The newest allowed date is each zone's own today.
    const ahead = todayIn("Pacific/Kiritimati"); // UTC+14
    const behind = todayIn("Pacific/Pago_Pago"); // UTC-11, always an earlier date
    expect(behind < ahead).toBe(true);
    expect(check("Pacific/Kiritimati", ahead)).toBe(true);
    expect(check("Pacific/Pago_Pago", ahead)).toBe(false);
    expect(check("Pacific/Pago_Pago", behind)).toBe(true);
  });
});

describe("the settings list", () => {
  it("uses current names, includes UTC and has no repeats", () => {
    const zones = listTimeZones();
    expect(zones).toContain("Asia/Kolkata");
    expect(zones).not.toContain("Asia/Calcutta");
    expect(zones).toContain("UTC");
    expect(new Set(zones).size).toBe(zones.length);
  });
  it("only offers names that parse back to themselves", () => {
    for (const zone of listTimeZones()) expect(parseTimeZone(zone), zone).toBe(zone);
  });
  it("keeps a stored zone in the list", () => {
    expect(listTimeZones("Etc/GMT+3")).toContain("Etc/GMT+3");
  });
  it("labels the offset", () => {
    const winter = new Date("2026-01-15T00:00:00Z");
    expect(offsetLabel("Asia/Kolkata", winter)).toBe("GMT+5:30");
    expect(offsetLabel("America/New_York", winter)).toBe("GMT-5");
  });
});
