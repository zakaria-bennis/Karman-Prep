import { describe, expect, it } from "vitest";
import { weekly } from "@/lib/tutor-portal/own-session-days";
import { changesFor, type KeptEvent, type PlannedSession } from "./plan";

const NOW = Date.parse("2027-03-01T12:00:00Z");
const DAY = 86_400_000;
const ZONE = "America/Chicago";
const at = (days: number) => new Date(NOW + days * DAY).toISOString();
const session = (id: string, days: number, more: Partial<PlannedSession> = {}): PlannedSession => ({
  id,
  studentId: "ethan",
  start: at(days),
  minutes: 60,
  link: "https://zoom.us/j/1",
  ...more,
});
const names = new Map<string, string | null>([
  ["ethan", "Ethan"],
  ["mia", null],
]);
const plan = (sessions: PlannedSession[], kept: KeptEvent[] = []) =>
  changesFor(sessions, names, kept, ZONE, NOW);
const keptOf = (sessions: PlannedSession[]): KeptEvent[] =>
  plan(sessions).write.map((w) => ({
    sessionId: w.sessionId,
    eventId: `e-${w.sessionId}`,
    hash: w.hash,
    start: w.event.start,
  }));

describe("what changes in a tutor's calendar", () => {
  it("puts in every coming session, the nearest first, and nothing about the student but a first name", () => {
    const { write } = plan([session("b", 9), session("a", 2), session("held", -1)]);
    expect(write.map((w) => w.sessionId)).toEqual(["a", "b"]);
    expect(write[0].event).toEqual({
      title: "SAT with Ethan",
      start: at(2),
      end: new Date(NOW + 2 * DAY + 3_600_000).toISOString(),
      zone: ZONE,
      link: "https://zoom.us/j/1",
    });
    expect(plan([session("a", 2, { studentId: "mia" })]).write[0].event.title).toBe("SAT session");
  });

  it("changes nothing when nothing changed, and only the one that moved", () => {
    const all = [session("a", 2), session("b", 9)];
    expect(plan(all, keptOf(all))).toEqual({ write: [], remove: [], forget: [] });
    const moved = plan([session("a", 3), all[1]], keptOf(all));
    expect(moved.write.map((w) => [w.sessionId, w.eventId])).toEqual([["a", "e-a"]]);
    expect(moved.remove).toEqual([]);
  });

  it("takes out a canceled one, and one whose student left; leaves what was held", () => {
    const all = [session("a", 2), session("b", 9, { studentId: "ethan" })];
    expect(plan([all[1]], keptOf(all)).remove.map((r) => r.sessionId)).toEqual(["a"]);
    const left = changesFor(all, new Map(), keptOf(all), ZONE, NOW);
    expect(left.remove).toHaveLength(2);
    const held: KeptEvent = { sessionId: "h", eventId: "e", hash: "x", start: at(-1) };
    expect(plan([session("h", -1)], [held])).toEqual({ write: [], remove: [], forget: [] });
    expect(plan([], [{ ...held, start: at(-20) }])).toEqual({
      write: [],
      remove: [],
      forget: ["h"],
    });
  });

  it("looks for one whose answer never came", () => {
    const [w] = plan(
      [session("a", 2)],
      [{ sessionId: "a", eventId: null, hash: null, start: at(2) }]
    ).write;
    expect(w.maybe).toBe(true);
  });

  it("keeps 7 PM at 7 PM when the clocks change", () => {
    // March 14, 2027: the clocks go forward in Chicago
    const starts = weekly("2027-03-10T01:00:00.000Z", 2, ZONE);
    const { write } = plan(starts.map((start, i) => session(`s${i}`, 0, { start })));
    const clock = (iso: string) =>
      new Date(iso).toLocaleTimeString("en-US", { timeZone: ZONE, hour: "numeric" });
    expect(write.map((w) => clock(w.event.start))).toEqual(["7 PM", "7 PM"]);
    expect(write.map((w) => w.event.start)).toEqual([
      "2027-03-10T01:00:00.000Z",
      "2027-03-17T00:00:00.000Z",
    ]);
  });
});
