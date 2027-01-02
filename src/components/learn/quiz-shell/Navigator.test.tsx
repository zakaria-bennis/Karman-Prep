// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { modeFor } from "@/lib/quiz/mode";
import { emptyWorkspace } from "@/lib/quiz/workspace";
import {
  narrowColumnsFor,
  filtersFor,
  NavigatorGrid,
  QuestionPicker,
  squareMatches,
  squareName,
  squaresFor,
  type SquareInfo,
} from "./Navigator";
import { FIXTURE } from "../../../../tests/quiz-shell/fixture/questions";

const qs = FIXTURE.map((f) => f.q);

describe("navigator", () => {
  it("names every state a square carries", () => {
    expect(
      squareName({
        index: 3,
        locked: false,
        answered: true,
        bookmarked: true,
        verdict: null,
      })
    ).toBe("Question 4, answered, bookmarked");
    expect(
      squareName({
        index: 0,
        locked: false,
        answered: true,
        bookmarked: true,
        verdict: "correct",
      })
    ).toBe("Question 1, answered, bookmarked, correct");
  });
  it("locks squares for questions the adaptive set has not picked yet", () => {
    const squares = squaresFor(
      8,
      qs.slice(0, 2),
      {},
      {},
      {},
      modeFor("skill", { hasTutor: false })
    );
    const onJump = vi.fn();
    render(<NavigatorGrid squares={squares} current={1} onJump={onJump} />);
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(8);
    expect(buttons[5]).toBeDisabled();
    expect(buttons[1]).toHaveAttribute("aria-current", "true");
    fireEvent.click(buttons[0]);
    expect(onJump).toHaveBeenCalledWith(0);
  });
  it("counts a typed answer only once it reads as a number", () => {
    const typed = { ...qs[0], answer_format: "numeric_entry" as const };
    const mode = modeFor("timed", { baseSeconds: 60, hasTutor: false });
    const answered = (answer: string) =>
      squaresFor(
        1,
        [typed],
        { [typed.id]: { ...emptyWorkspace(), answer } },
        {},
        { [typed.id]: true },
        mode
      )[0].answered;
    for (const none of ["1.2.3", "1/0", "-", "7/", ""]) expect(answered(none), none).toBe(false);
    for (const some of ["12", "-7/3", ".5"]) expect(answered(some), some).toBe(true);
  });
  it("shows right and wrong only in instant mode", () => {
    const ws = { [qs[0].id]: { ...emptyWorkspace(), answer: "A" } };
    const reviews = { [qs[0].id]: { ...FIXTURE[0].key, isCorrect: false, studentAnswer: "A" } };
    expect(
      squaresFor(2, qs, ws, reviews, {}, modeFor("skill", { hasTutor: false }))[0].verdict
    ).toBe("wrong");
    expect(
      squaresFor(2, qs, ws, reviews, {}, modeFor("timed", { baseSeconds: 60, hasTutor: false }))[0]
        .verdict
    ).toBeNull();
  });
});

describe("the expanded question selector", () => {
  const square = (index: number, over: Partial<SquareInfo> = {}): SquareInfo => ({
    index,
    locked: false,
    answered: false,
    bookmarked: false,
    verdict: null,
    ...over,
  });
  it("offers nothing to look for when every question is the same", () => {
    expect(filtersFor([square(0), square(1), square(2)])).toEqual([]);
  });
  it("a timed section offers Unanswered and Bookmarked, with how many", () => {
    const squares = [
      square(0, { answered: true }),
      square(1, { bookmarked: true }),
      square(2, { answered: true, bookmarked: true }),
      square(3, { locked: true }),
    ];
    expect(filtersFor(squares)).toEqual([
      { filter: "all", count: 4 },
      { filter: "open", count: 1 },
      { filter: "saved", count: 2 },
    ]);
  });
  it("a quiz that grades as it goes offers Missed instead", () => {
    const squares = [
      square(0, { answered: true, verdict: "correct" }),
      square(1, { answered: true, verdict: "wrong", bookmarked: true }),
      square(2),
    ];
    expect(filtersFor(squares).map((f) => f.filter)).toEqual(["all", "missed", "saved"]);
  });
  it("choosing a filter dims the rest and leaves every tile where it was", () => {
    const squares = [
      square(0, { answered: true }),
      square(1, { bookmarked: true }),
      square(2, { answered: true }),
    ];
    const onJump = vi.fn();
    render(<QuestionPicker squares={squares} current={0} onJump={onJump} />);
    fireEvent.click(screen.getByRole("button", { name: /Bookmarked/ }));
    const tiles = screen.getAllByRole("button", { name: /^Question/ });
    expect(tiles).toHaveLength(3);
    expect(tiles.map((t) => t.closest("li")!.hasAttribute("data-dim"))).toEqual([
      true,
      false,
      true,
    ]);
    fireEvent.click(tiles[1]);
    expect(onJump).toHaveBeenCalledWith(1);
    expect(squareMatches(squares[1], "open")).toBe(true);
    expect(squareMatches(squares[0], "open")).toBe(false);
  });
  it("questions not open yet are marked on the cell, where the entrance cannot undo it, and say why", () => {
    const squares = [square(0), square(1, { locked: true })];
    const { rerender } = render(<QuestionPicker squares={squares} current={0} onJump={vi.fn()} />);
    const cells = screen.getAllByRole("listitem");
    expect(cells.map((c) => c.hasAttribute("data-locked"))).toEqual([false, true]);
    expect(screen.getByText(/opens after you answer/)).toBeTruthy();
    rerender(<QuestionPicker squares={[square(0), square(1)]} current={0} onJump={vi.fn()} />);
    expect(screen.queryByText(/opens after you answer/)).toBeNull();
  });
});

describe("the grid's colors (founder, 2026-12-18)", () => {
  const sq = (over: Partial<SquareInfo>): SquareInfo => ({
    index: 0,
    locked: false,
    answered: false,
    bookmarked: false,
    verdict: null,
    ...over,
  });
  it("tells unanswered, answered and bookmarked apart, and a bookmark keeps its sign", () => {
    const squares = [
      sq({ index: 0 }),
      sq({ index: 1, answered: true }),
      sq({ index: 2, answered: true, bookmarked: true }),
    ];
    render(<NavigatorGrid squares={squares} current={-1} onJump={() => {}} />);
    const [open, answered, saved] = screen.getAllByRole("button");
    expect(open).toHaveAttribute("data-state", "open");
    expect(open).not.toHaveAttribute("data-saved");
    expect(answered).toHaveAttribute("data-state", "answered");
    expect(saved).toHaveAttribute("data-saved", "true");
    // the bookmark's sign
    expect(saved.querySelectorAll("svg")).toHaveLength(1);
  });
});

it("keeps every square wide enough on the narrowest phones", () => {
  // 288 pixels inside the sheet, 5 between two squares
  for (let total = 1; total <= 54; total++) {
    const cols = narrowColumnsFor(total);
    expect((288 - (cols - 1) * 5) / cols).toBeGreaterThanOrEqual(27);
  }
});
