// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { modeFor } from "@/lib/quiz/mode";
import { emptyWorkspace } from "@/lib/quiz/workspace";
import {
  filtersFor,
  GridKey,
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
        marked: true,
        bookmarked: false,
        verdict: null,
      })
    ).toBe("Question 4, answered, marked for review");
    expect(
      squareName({
        index: 0,
        locked: false,
        answered: true,
        marked: false,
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
    marked: false,
    bookmarked: false,
    verdict: null,
    ...over,
  });
  it("offers nothing to look for when every question is the same", () => {
    expect(filtersFor([square(0), square(1), square(2)])).toEqual([]);
  });
  it("a timed section offers Unanswered and Marked, with how many", () => {
    const squares = [
      square(0, { answered: true }),
      square(1, { marked: true }),
      square(2, { answered: true, marked: true }),
      square(3, { locked: true }),
    ];
    expect(filtersFor(squares)).toEqual([
      { filter: "all", count: 4 },
      { filter: "open", count: 1 },
      { filter: "marked", count: 2 },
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
      square(1, { marked: true }),
      square(2, { answered: true }),
    ];
    const onJump = vi.fn();
    render(<QuestionPicker squares={squares} current={0} onJump={onJump} />);
    fireEvent.click(screen.getByRole("button", { name: /Marked/ }));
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
});

describe("the grid's colors (founder, 2026-12-18)", () => {
  const sq = (over: Partial<SquareInfo>): SquareInfo => ({
    index: 0,
    locked: false,
    answered: false,
    marked: false,
    bookmarked: false,
    verdict: null,
    ...over,
  });
  it("tells unanswered, answered and bookmarked apart, and a bookmark keeps its sign", () => {
    const squares = [
      sq({ index: 0 }),
      sq({ index: 1, answered: true }),
      sq({ index: 2, answered: true, bookmarked: true, marked: true }),
    ];
    render(<NavigatorGrid squares={squares} current={-1} onJump={() => {}} />);
    const [open, answered, saved] = screen.getAllByRole("button");
    expect(open).toHaveAttribute("data-state", "open");
    expect(open).not.toHaveAttribute("data-saved");
    expect(answered).toHaveAttribute("data-state", "answered");
    expect(saved).toHaveAttribute("data-saved", "true");
    // both signs: marked for review and the bookmark
    expect(saved.querySelectorAll("svg")).toHaveLength(2);
  });
  it("a grid not graded yet has a key; a graded one does not", () => {
    const { unmount } = render(
      <GridKey squares={[sq({ answered: true }), sq({ index: 1, marked: true })]} />
    );
    const key = screen.getByRole("list", { name: "Key" });
    expect(key.textContent).toContain("Unanswered");
    expect(key.textContent).toContain("Answered");
    expect(key.textContent).toContain("Bookmarked");
    expect(key.textContent).toContain("Marked for review");
    unmount();
    render(<GridKey squares={[sq({ answered: true, verdict: "correct" })]} />);
    expect(screen.queryByRole("list", { name: "Key" })).toBeNull();
  });
});
