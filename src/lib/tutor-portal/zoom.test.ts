// B5: a Zoom recording belongs only to the session whose own time it started in.
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { inWindow, recordingsFor as pick } from "./zoom-parts";

type Pick = Parameters<typeof pick>;
const recordingsFor = (list: Pick[0], session: Pick[1], beside: Partial<Pick[2]> = {}) =>
  pick(list, session, { others: [], alone: false, ...beside });

const four = { start: "2026-11-28T22:00:00Z", end: "2026-11-28T23:00:00Z" };
const five = { start: "2026-11-28T23:00:00Z", end: "2026-11-29T00:00:00Z" };

describe("a recording's session", () => {
  it("takes a recording that starts a little early or late, inside the session", () => {
    expect(inWindow("2026-11-28T21:50:00Z", four)).toBe(true);
    expect(inWindow("2026-11-28T22:20:00Z", four)).toBe(true);
  });

  it("never gives the 4:00 recording to the 5:00 student on the same personal link", () => {
    const at4 = { uuid: "m4", start_time: "2026-11-28T21:58:00Z" };
    const at5 = { uuid: "m5", start_time: "2026-11-28T23:01:00Z" };
    expect(inWindow(at4.start_time, five)).toBe(false);
    expect(recordingsFor([at4, at5], five)).toEqual([at5]);
    expect(recordingsFor([at4], five)).toEqual([]);
    expect(recordingsFor([at4, at5], four)).toEqual([at4]);
  });

  it("gives a recording begun early for the 5:00 student to nobody else, even with no 4:00 one", () => {
    const early = { uuid: "m5", start_time: "2026-11-28T22:47:00Z" };
    expect(recordingsFor([early], four)).toEqual([]);
    expect(recordingsFor([early], five)).toEqual([early]);
  });

  it("takes both parts of a meeting that was left and started again, in order", () => {
    const one = { id: 7, uuid: "a", start_time: "2026-11-28T22:00:00Z", duration: 22 };
    const two = { id: 7, uuid: "b", start_time: "2026-11-28T22:25:00Z" };
    const other = { id: 8, uuid: "c", start_time: "2026-11-28T22:30:00Z" };
    expect(recordingsFor([two, other, one], four)).toEqual([one, two]);
    expect(recordingsFor([two, other, one], { ...four, meetingId: "8" })).toEqual([other]);
  });

  it("joins no part that Zoom gives no end before, or that begins long after", () => {
    const one = { id: 7, uuid: "a", start_time: "2026-11-28T22:00:00Z" };
    const two = { id: 7, uuid: "b", start_time: "2026-11-28T22:25:00Z" };
    expect(recordingsFor([one, two], four)).toEqual([one]);
    const ended = {
      ...one,
      recording_files: [{ recording_end: "2026-11-28T22:19:00Z" }],
    };
    expect(recordingsFor([ended, two], four)).toEqual([ended]);
    const lately = { ...one, recording_files: [{ recording_end: "2026-11-28T22:21:00Z" }] };
    expect(recordingsFor([lately, two], four)).toEqual([lately, two]);
  });

  it("takes every part inside its time in a room of its own, whatever the gap or the next session", () => {
    const room = { ...four, meetingId: "8" };
    const part = (uuid: string, clock: string, duration: number) => ({
      ...{ id: 8, uuid, duration },
      start_time: `2026-11-28T${clock}:00Z`,
    });
    const parts = [part("a", "21:50", 5), part("b", "22:02", 1), part("c", "22:40", 18)];
    const beside = { others: [Date.parse(five.start)] };
    expect(recordingsFor(parts, room, { ...beside, alone: true })).toEqual(parts);
    expect(recordingsFor(parts, room, beside)).not.toContain(parts[2]);
  });

  it("passes over a false start for the real one, in the same room and nobody else's", () => {
    const part = (id: number, uuid: string, clock: string, duration?: number) => ({
      ...{ id, uuid, duration },
      start_time: `2026-11-28T${clock}:00Z`,
    });
    const start = part(7, "a", "22:00", 2);
    const real = part(7, "b", "22:09", 48);
    expect(recordingsFor([start, real], four)).toEqual([real]);
    // three minutes is a session's own beginning, and what comes long after it is left out
    const longer = part(7, "a", "22:00", 3);
    expect(recordingsFor([longer, real], four)).toEqual([longer]);
    // nearer to the next session, in another room, or of a length Zoom does not say
    const next = { others: [Date.parse(five.start)] };
    expect(recordingsFor([start, part(7, "c", "22:40", 20)], four, next)).toEqual([start]);
    expect(recordingsFor([start, part(9, "d", "22:09", 48)], four)).toEqual([start]);
    expect(recordingsFor([start, part(7, "e", "22:09")], four)).toEqual([start]);
    // and none when the false start itself could be another's
    expect(recordingsFor([start, real], four, { others: [Date.parse(four.start)] })).toEqual([]);
  });

  it("outside its time, takes the only recording of a room of its own, and no other", () => {
    const room = { ...four, meetingId: "8" };
    const next = { id: 8, uuid: "n", start_time: "2026-11-29T22:00:00Z" };
    const before = { id: 8, uuid: "p", start_time: "2026-11-27T22:00:00Z" };
    expect(recordingsFor([next], room, { alone: true })).toEqual([next]);
    expect(recordingsFor([next], room)).toEqual([]);
    expect(recordingsFor([next, before], room, { alone: true })).toEqual([]);
  });

  it("still finds a 15 minute session's", () => {
    const short = { start: "2026-11-28T22:00:00Z", end: "2026-11-28T22:15:00Z" };
    expect(inWindow("2026-11-28T22:02:00Z", short)).toBe(true);
  });
});
