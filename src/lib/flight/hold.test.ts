import { afterEach, describe, expect, it, vi } from "vitest";
import { behind, cover, onLayers, show } from "./hold";

const undo: (() => void)[] = [];
const up = (off: () => void) => {
  undo.push(off);
  return off;
};
afterEach(() => undo.splice(0).forEach((off) => off()));

describe("what holds still behind something else", () => {
  it("the page's landscape rests under the Library's sky, and moves again once that is gone", () => {
    expect(behind("page")).toBe(false);
    const off = up(cover());
    expect(behind("page")).toBe(true);
    expect(behind("cover")).toBe(false);
    off();
    expect(behind("page")).toBe(false);
  });

  it("a quiz over the Library moves, and the Library's sky under it rests", () => {
    up(cover());
    const off = up(show({}, "front"));
    expect(behind("front")).toBe(false);
    expect(behind("cover")).toBe(true);
    off();
    expect(behind("cover")).toBe(false);
  });

  it("whoever listens looks again when something comes and when it goes", () => {
    const look = vi.fn();
    up(onLayers(look));
    cover()();
    expect(look).toHaveBeenCalledTimes(2);
  });
});
