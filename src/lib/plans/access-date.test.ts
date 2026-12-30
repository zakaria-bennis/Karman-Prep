import { describe, expect, it } from "vitest";
import { accessDateOf, waitingDate, type SatDateMove } from "./access-date";

const BOUGHT = "2026-12-01T12:00:00Z";
let n = 0;
const move = (from: string | null, to: string | null, agreed = false): SatDateMove => ({
  from,
  to,
  agreed,
  at: new Date(Date.parse("2026-12-10T12:00:00Z") + ++n * 60_000).toISOString(),
});
const of = (saved: string | null, ...moves: SatDateMove[]) =>
  accessDateOf({ saved, moves, since: BOUGHT });

const [MAR, MAY, JUN, AUG] = ["2027-03-06", "2027-05-01", "2027-06-05", "2027-08-28"];

describe("the date a purchase's access follows", () => {
  it("is the date on the account while nothing has been recorded", () => {
    expect(of(MAR)).toEqual({ day: MAR, waiting: null });
    expect(of(null)).toEqual({ day: null, waiting: null });
  });

  it("starts with the first date saved", () => {
    expect(of(MAR, move(null, MAR))).toEqual({ day: MAR, waiting: null });
  });

  it("follows one move to a later date, for a student who already had one too", () => {
    expect(of(MAY, move(MAR, MAY))).toEqual({ day: MAY, waiting: null });
    expect(of(MAY, move(null, MAR), move(MAR, MAY))).toEqual({ day: MAY, waiting: null });
  });

  it("a later date that is no SAT date is saved and waits, and leaves the one move", () => {
    const PSAT = "2027-10-13";
    expect(of(PSAT, move(MAR, PSAT))).toEqual({ day: MAR, waiting: PSAT });
    expect(of(MAY, move(MAR, PSAT), move(PSAT, MAY))).toEqual({ day: MAY, waiting: null });
    expect(of(PSAT, move(MAR, PSAT, true))).toEqual({ day: PSAT, waiting: null });
    expect(of(PSAT, move(null, PSAT))).toEqual({ day: PSAT, waiting: null });
  });

  it("keeps the date it had after a further move, and says which one waits", () => {
    expect(of(JUN, move(MAR, MAY), move(MAY, JUN))).toEqual({ day: MAY, waiting: JUN });
    expect(of(AUG, move(MAR, MAY), move(MAY, JUN), move(JUN, AUG))).toEqual({
      day: MAY,
      waiting: AUG,
    });
  });

  it("follows the further date once it is agreed to, and only that one", () => {
    const yes = [move(MAR, MAY), move(MAY, JUN), move(JUN, JUN, true)];
    expect(of(JUN, ...yes)).toEqual({ day: JUN, waiting: null });
    expect(of(AUG, ...yes, move(JUN, AUG))).toEqual({ day: JUN, waiting: AUG });
  });

  it("a date a tutor sets is agreed to already, and leaves the student's own move", () => {
    expect(of(MAY, move(MAR, MAY, true)).day).toBe(MAY);
    expect(of(JUN, move(MAR, MAY, true), move(MAY, JUN))).toEqual({ day: JUN, waiting: null });
  });

  it("an earlier date is free: it takes nothing back and uses no move", () => {
    expect(of(MAR, move(MAY, MAR))).toEqual({ day: MAY, waiting: null });
    // back again, then the one move
    expect(of(JUN, move(MAY, MAR), move(MAR, MAY), move(MAY, JUN))).toEqual({
      day: JUN,
      waiting: null,
    });
    // a further date given up for an earlier one asks for nothing
    expect(of(MAY, move(MAR, MAY), move(MAY, JUN), move(JUN, MAY)).waiting).toBeNull();
  });

  it("clearing the date keeps the one access had", () => {
    expect(of(null, move(MAR, null))).toEqual({ day: MAR, waiting: null });
    expect(of(JUN, move(MAR, null), move(null, MAY), move(MAY, JUN))).toEqual({
      day: MAY,
      waiting: JUN,
    });
  });

  it("each purchase starts again from the date held when it was made", () => {
    const old = [
      { from: MAR, to: MAY, agreed: false, at: "2026-10-01T00:00:00Z" },
      { from: MAY, to: JUN, agreed: false, at: "2026-11-01T00:00:00Z" },
    ];
    expect(of(JUN, ...old)).toEqual({ day: JUN, waiting: null });
    expect(of(AUG, ...old, move(JUN, AUG))).toEqual({ day: AUG, waiting: null });
    expect(accessDateOf({ saved: JUN, moves: old, since: null })).toEqual({
      day: MAY,
      waiting: JUN,
    });
  });

  it("a date already behind the student when they bought is not the first", () => {
    const past = "2026-11-07";
    expect(of(past).day).toBe(past);
    expect(of(MAY, move(past, MAR), move(MAR, MAY))).toEqual({ day: MAY, waiting: null });
  });

  it("a date put right by a week is no move", () => {
    expect(of(MAY, move("2027-03-13", MAR), move(MAR, MAY))).toEqual({ day: MAY, waiting: null });
  });

  it("a date saved with no record counts as a move", () => {
    expect(of(JUN, move(MAR, MAY))).toEqual({ day: MAY, waiting: JUN });
    expect(of(MAY, move(null, MAR))).toEqual({ day: MAY, waiting: null });
  });

  it("stops asking once the later date is behind the student", () => {
    const access = { day: MAY, waiting: JUN };
    expect(waitingDate(access, new Date("2027-06-05T18:00:00Z"))).toBe(JUN);
    expect(waitingDate(access, new Date("2027-06-06T18:00:00Z"))).toBeNull();
  });
});
