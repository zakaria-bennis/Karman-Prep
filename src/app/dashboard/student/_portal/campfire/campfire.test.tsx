// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Campfire } from "./Campfire";
import { fireFor } from "./engine";

vi.mock("../practice", () => ({ Icon: ({ name }: { name: string }) => <i data-testid={name} /> }));

afterEach(() => vi.restoreAllMocks());

describe("the campfire", () => {
  it("is laid but not lit before the first day", () => {
    expect(fireFor({ days: 0, kept: false })).toEqual({ logs: 0, tall: 0, wide: 0, glow: 0 });
  });

  it("takes a piece of wood a day for a week, then keeps growing", () => {
    const won = [1, 2, 3, 4, 5, 6, 7].map((days) => fireFor({ days, kept: true }));
    expect(won.map((f) => f.logs)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    const tall = [...won, fireFor({ days: 14, kept: true }), fireFor({ days: 30, kept: true })];
    tall.slice(1).forEach((f, i) => expect(f.tall).toBeGreaterThan(tall[i].tall));
  });

  it("burns low until the day's first task, and has a log to throw on every day", () => {
    for (const days of [1, 3, 6, 7, 20, 100]) {
      const low = fireFor({ days, kept: false });
      const next = fireFor({ days: days + 1, kept: true });
      expect(low.tall).toBeLessThan(next.tall * 0.7);
      expect(next.logs).toBe(low.logs + 1);
    }
  });

  it("falls back to the small flame where the picture cannot be drawn", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    render(<Campfire days={6} kept={false} />);
    expect(screen.getByTestId("flame")).toBeTruthy();
    expect(document.querySelector("canvas")).toBeNull();
  });
});
