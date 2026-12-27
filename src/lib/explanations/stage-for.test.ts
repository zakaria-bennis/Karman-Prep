import { describe, expect, it } from "vitest";
import { stageFor } from "./stage-for";

const drawing = (stop: number, ...labels: string[]) => ({
  stop,
  figure: { labels: labels.map((text) => ({ on: text, text })) },
});
const triangle = [
  drawing(0, "A", "B", "37°"),
  drawing(1, "A", "B", "37°", "hypotenuse"),
  drawing(2, "A", "B", "D", "37°", "hypotenuse", "(51, 30)"),
];

describe("the drawing beside the words", () => {
  it("is drawn as far as the step has come", () => {
    expect([0, 1, 2, 5].map((stop) => stageFor(triangle, stop))).toEqual([0, 1, 2, 2]);
    expect(stageFor(triangle, null)).toBe(2);
  });
  it("is the first one that shows what a reason speaks of", () => {
    expect(stageFor(triangle, 0, "Side \\(AB\\) is next to the angle.")).toBe(0);
    expect(stageFor(triangle, 0, "The {1:hypotenuse} is on the bottom.")).toBe(1);
    expect(stageFor(triangle, 0, "The point \\((51,\\ 30)\\) is on the line.")).toBe(2);
    expect(stageFor(triangle, 0, "It reaches {2:30 million} at about 51 minutes.")).toBe(2);
    expect(stageFor(triangle, 0, "It reaches 30 million at about 36 minutes.")).toBe(0);
    expect(stageFor(triangle, 0, "Then \\(\\angle ADB\\) is \\(37^\\circ\\).")).toBe(2);
  });
  it("does not take a part of a number or of a word for a label", () => {
    const sums = [drawing(0, "30"), drawing(1, "30", "100", "end")];
    expect(stageFor(sums, 0, "It depends on \\(1{,}100\\), \\(100.5\\) and \\(2100\\).")).toBe(0);
    expect(stageFor(sums, 0, "The total is \\(100\\).")).toBe(1);
  });
});
