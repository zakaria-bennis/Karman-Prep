// @vitest-environment jsdom
// A time trial's bars go by the round's own clock (2026-12-28: a student who worked on paper for a minute
// and a half got a bar of 30 seconds, and looked faster than they were).
import { beforeEach, describe, expect, it } from "vitest";
import { forgetOpenTimes, openTimes } from "./open-times";

const START = Date.parse("2026-12-28T18:00:00Z");
const at = (seconds: number) => START + seconds * 1000;
const round = { start: START, end: at(600), fresh: true };
const seconds = (ms: Record<string, number>) =>
  Object.fromEntries(Object.entries(ms).map(([id, n]) => [id, n / 1000]));

beforeEach(() => sessionStorage.clear());

describe("how long each question was open", () => {
  it("counts from the round's start, whatever the student touched, and adds up to the time used", () => {
    const open = openTimes("r", round);
    open.show("q1", at(2));
    open.show("q2", at(92));
    open.show("q3", at(100));
    expect(seconds(open.upTo(at(160)))).toEqual({ q1: 92, q2: 8, q3: 60 });
  });

  it("adds both times of a question left and opened again", () => {
    const open = openTimes("r", round);
    open.show("q1", at(0));
    open.show("q2", at(40));
    open.show("q1", at(50));
    expect(seconds(open.upTo(at(75)))).toEqual({ q1: 65, q2: 10 });
  });

  it("goes on through a reload, as the round's clock does", () => {
    openTimes("r", round).show("q1", at(0));
    openTimes("r", round).show("q2", at(30));
    // closed on question 2 and opened again there two minutes later
    const again = openTimes("r", round);
    again.show("q2", at(150));
    expect(seconds(again.upTo(at(160)))).toEqual({ q1: 30, q2: 130 });
  });

  it("stops with the round: a page left open overnight is not a night on one question", () => {
    const open = openTimes("r", round);
    open.show("q1", at(0));
    open.show("q2", at(500));
    expect(seconds(open.upTo(at(40_000)))).toEqual({ q1: 500, q2: 100 });
  });

  it("does not guess at what came before on another device", () => {
    const open = openTimes("r", { ...round, fresh: false });
    open.show("q5", at(300));
    expect(seconds(open.upTo(at(320)))).toEqual({ q5: 20 });
  });

  it("takes nothing off when the device's clock goes back, and starts over once forgotten", () => {
    const open = openTimes("r", round);
    open.show("q1", at(0));
    open.show("q2", at(50));
    open.show("q3", at(45));
    expect(Object.values(open.upTo(at(60))).every((ms) => ms >= 0)).toBe(true);
    forgetOpenTimes("r");
    const next = openTimes("r", round);
    next.show("q1", at(0));
    expect(seconds(next.upTo(at(5)))).toEqual({ q1: 5 });
  });
});
