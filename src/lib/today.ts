// Where the group is in the trip right now (product plan, section 2): before
// the trip the itinerary is a plan to arrange, during the trip it should
// answer "what now, what next, which ticket", and afterwards it becomes a
// look back. Pure functions so the rules can be tested without a browser.

import type { ItineraryItem, Trip } from "./types";

export type TripPhase = "before" | "during" | "after";

export interface Clock {
  /** "YYYY-MM-DD" in the trip's time zone. */
  date: string;
  /** Minutes since midnight in the trip's time zone. */
  minutes: number;
}

/** The current date and time at the destination. "local" uses this device's zone. */
export function clockIn(timeZone: string, now: Date = new Date()): Clock {
  const zone = timeZone && timeZone !== "local" ? timeZone : undefined;
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
  } catch {
    // Unknown zone name: fall back to this device's zone.
    return clockIn("local", now);
  }
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

export function tripPhase(trip: Pick<Trip, "startDate" | "endDate">, today: string): TripPhase {
  if (today < trip.startDate) return "before";
  if (today > trip.endDate) return "after";
  return "during";
}

export interface NowNext {
  now?: ItineraryItem;
  next?: ItineraryItem;
  then?: ItineraryItem;
}

/**
 * Picks the current and upcoming items of one day.
 *
 * With a clock (the day is today), "now" is the item whose time window
 * contains the current minute, and "next" is the first later item not yet
 * checked in. Without a clock (previewing a day that isn't today), there is
 * no "now" and "next" is simply the first item not yet checked in.
 */
export function nowAndNext(dayItems: ItineraryItem[], minutes: number | null): NowNext {
  const items = [...dayItems].sort((a, b) => a.start - b.start);
  if (minutes === null) {
    const open = items.filter((i) => !i.checkedIn);
    return { next: open[0], then: open[1] };
  }
  const now = items.find((i) => i.start <= minutes && minutes < i.start + i.duration);
  const upcoming = items.filter((i) => i !== now && i.start > minutes && !i.checkedIn);
  return { now, next: upcoming[0], then: upcoming[1] };
}

/**
 * The day to show when the group is on the trip: today if the trip is under
 * way, otherwise the first day that still has something left to do (so a
 * preview before the trip lands somewhere useful).
 */
export function focusDay(days: string[], items: ItineraryItem[], today: string): string {
  if (days.includes(today)) return today;
  const open = days.find((d) => items.some((i) => i.date === d && i.kind === "activity" && !i.checkedIn));
  return open ?? days[0];
}
