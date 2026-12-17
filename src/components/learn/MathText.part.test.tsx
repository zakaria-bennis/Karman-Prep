// @vitest-environment jsdom
// A math stem shown in two parts (QuestionContent.tsx): the calculator still reads the whole stem.
import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { explainStem, type StemInput } from "@/lib/calculator-transfer/classify";
import { splitMathStem } from "@/lib/quiz/stem-layout";
import MathText from "./MathText";

const seen: { latex: string; segmentIndex?: number; stem?: StemInput }[] = [];
vi.mock("@/components/calculator/CalculatorSourceAction", () => ({
  CalculatorSourceAction: (p: (typeof seen)[number]) => {
    seen.push(p);
    return null;
  },
}));

describe("MathText partOf", () => {
  beforeEach(() => void seen.splice(0));

  it("gives the question the setup's function, and every math its own place", () => {
    const text = "The function $f$ is defined by $f(x) = 3x + 2$. What is the value of $f(5)$?";
    const split = splitMathStem(text)!;
    expect(split.ask).toBe("What is the value of $f(5)$?");
    const part = (words: string, before: string) =>
      render(
        <MathText
          text={words}
          calculator
          serializedFunctionLines
          partOf={{ whole: split.whole, before }}
        />
      );
    part(split.lead, "");
    part(split.ask, split.lead);

    const places = new Map(seen.map((s) => [s.segmentIndex, s.latex]));
    expect([...places.values()]).toEqual(["f", "f(x) = 3x + 2", "f(5)"]);
    const last = seen.at(-1)!;
    expect(JSON.stringify(explainStem(last.stem!).get(last.segmentIndex!))).toContain("3x + 2");
    // alone, the question has no f: this is what the two parts used to send
    const alone = explainStem({ text: split.ask, serializedFunctionLines: true });
    expect(JSON.stringify([...alone.values()])).not.toContain("3x + 2");
  });
});
