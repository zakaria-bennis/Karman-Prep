import { afterEach, describe, expect, it, vi } from "vitest";
import { behind, cover, make, onLayers, show, whenMade } from "./hold";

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

describe("a landscape nobody sees yet", () => {
  const place = () => {
    let on = false;
    void whenMade(() => !behind("page")).then(() => (on = true));
    return async () => {
      await new Promise((r) => setTimeout(r, 0));
      return on;
    };
  };

  it("waits for the Library's scene, though it came onto the page first", async () => {
    const started = place();
    up(cover());
    const stands = up(make());
    expect(await started()).toBe(false);
    stands();
    expect(await started()).toBe(true);
  });

  it("starts at once where nothing is being made, or when the Library is left before its scene stands", async () => {
    expect(await place()()).toBe(true);
    const off = up(cover());
    up(make());
    const started = place();
    expect(await started()).toBe(false);
    off();
    expect(await started()).toBe(true);
  });
});
