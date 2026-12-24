import { expect, it } from "vitest";
import { holdsWords } from "./guide-text";

it("tells words with math inside from TeX whose new row opens on a bracket", () => {
  expect(holdsWords("\\(5\\) for each token")).toBe(true);
  expect(holdsWords("cost: \\(3x\\)")).toBe(true);
  expect(holdsWords("\\begin{aligned}(0,1)&:2<3\\\\(1,0)&:4<5\\end{aligned}")).toBe(false);
});
