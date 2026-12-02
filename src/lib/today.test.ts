import { describe, expect, it } from "vitest";
import { clockIn, focusDay, nowAndNext, tripPhase } from "./today";
import type { ItineraryItem } from "./types";

const item = (id: string, start: number, duration = 60, extra: Partial<ItineraryItem> = {}): ItineraryItem => ({
  id,
  tripId: "t",
  date: "2027-04-13",
  title: id,
  start,
  duration,
  fixed: false,
  kind: "activity",
  checkedIn: false,
  aiGenerated: false,
  createdBy: "u",
  createdAt: "2026-01-01T00:00:00Z",
  ...extra,
});

describe("clockIn", () => {
  it("reads the date and time in the trip's zone", () => {
    // 23:30 UTC on Apr 12 is 01:30 on Apr 13 in Paris (UTC+2 in April).
    const c = clockIn("Europe/Paris", new Date("2027-04-12T23:30:00Z"));
    expect(c).toEqual({ date: "2027-04-13", minutes: 90 });
  });

  it("falls back to the device zone for unknown zone names", () => {
    expect(() => clockIn("Not/AZone")).not.toThrow();
  });
});

describe("tripPhase", () => {
  const trip = { startDate: "2027-04-12", endDate: "2027-04-17" };
  it("is before, during or after the trip", () => {
    expect(tripPhase(trip, "2027-04-11")).toBe("before");
    expect(tripPhase(trip, "2027-04-12")).toBe("during");
    expect(tripPhase(trip, "2027-04-17")).toBe("during");
    expect(tripPhase(trip, "2027-04-18")).toBe("after");
  });
});

describe("nowAndNext", () => {
  const day = [item("louvre", 600, 180), item("cafe", 810, 60), item("orsay", 900, 120)];

  it("finds the current item and the next two", () => {
    const r = nowAndNext(day, 700);
    expect(r.now?.id).toBe("louvre");
    expect(r.next?.id).toBe("cafe");
    expect(r.then?.id).toBe("orsay");
  });

  it("skips items already checked in", () => {
    const r = nowAndNext([item("louvre", 600, 180), item("cafe", 810, 60, { checkedIn: true }), item("orsay", 900)], 700);
    expect(r.next?.id).toBe("orsay");
  });

  it("without a clock, the next item is the first one not checked in", () => {
    const r = nowAndNext([item("louvre", 600, 180, { checkedIn: true }), item("cafe", 810)], null);
    expect(r.now).toBeUndefined();
    expect(r.next?.id).toBe("cafe");
  });

  it("returns nothing when the day is done", () => {
    expect(nowAndNext(day, 1400)).toEqual({ now: undefined, next: undefined, then: undefined });
  });
});

describe("focusDay", () => {
  const days = ["2027-04-12", "2027-04-13", "2027-04-14"];
  it("uses today during the trip", () => {
    expect(focusDay(days, [], "2027-04-13")).toBe("2027-04-13");
  });
  it("otherwise picks the first day with something left", () => {
    const items = [
      item("a", 600, 60, { date: "2027-04-12", checkedIn: true }),
      item("b", 600, 60, { date: "2027-04-13" }),
    ];
    expect(focusDay(days, items, "2026-12-01")).toBe("2027-04-13");
  });
});
