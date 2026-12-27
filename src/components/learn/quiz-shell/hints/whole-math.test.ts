// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { stacksIn, wholeMath } from "./whole-math";

const box = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  width,
  height,
});

describe("a fraction in the light of a hint", () => {
  it("is one piece with the rest of its line, and the line below keeps its own", () => {
    // 1/2 above x + y = 42: the numerator, the denominator, then the rest
    const lines = [box(10, 24, 8, 16), box(10, 4, 8, 16), box(19, 14, 80, 18)];
    const below = box(10, 44, 90, 18);
    expect(wholeMath([...lines, below], [box(10, 4, 8, 36)])).toEqual([box(10, 4, 89, 36), below]);
  });

  it("stands alone where nothing is lit beside it", () => {
    const word = box(200, 14, 60, 18);
    expect(wholeMath([word], [box(10, 4, 8, 36)])).toEqual([word, box(10, 4, 8, 36)]);
  });

  it("is lit however small it is, where a lone comma is not", () => {
    // 1/2 as an exponent: its two numbers and its box are all thinner than a comma's light
    const half = [box(10, 4, 5, 8), box(10, 14, 5, 8)];
    expect(wholeMath(half, [box(10, 4, 5, 18)])).toEqual([box(10, 4, 5, 18)]);
    expect(wholeMath([box(40, 4, 5, 18)], [])).toEqual([]);
  });

  it("is one only when the light holds all of it, and the outer one counts", () => {
    document.body.innerHTML = `<p>so <span class="katex"><span class="katex-html"><span class="sqrt"><i>9</i><span class="mfrac"><i>2</i><b>1</b><s>\u200b</s></span></span><u>x</u></span></span></p>`;
    const range = (from: Node, to: Node) => {
      const r = document.createRange();
      r.setStart(from, 0);
      r.setEnd(to, to.textContent!.length);
      return r;
    };
    const [nine, two] = [...document.querySelectorAll("i")].map((n) => n.firstChild!);
    const one = document.querySelector("b")!.firstChild!;
    const x = document.querySelector("u")!.firstChild!;
    const names = (r: Range) => stacksIn([r]).map((e) => e.className);
    expect(names(range(nine, x))).toEqual(["sqrt"]);
    expect(names(range(two, x))).toEqual(["mfrac"]);
    expect(names(range(two, one))).toEqual(["mfrac"]);
    expect(names(range(two, two))).toEqual([]);
    expect(names(range(x, x))).toEqual([]);
  });
});
