// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { installDomStubs } from "@/components/calculator/__fixtures__/dom-stubs";
import { transferSelection } from "@/components/calculator/transfer-selection";
import MathText from "./MathText";

// The drawn math and the calculator's keys must split the same text, or a button vanishes (the
// run-shift guard draws nothing). Invented stems only: the repository is public.
vi.mock("@/components/calculator/bridge-context", async (original) => {
  const real = await original<typeof import("@/components/calculator/bridge-context")>();
  return {
    ...real,
    useCalculator: () => ({
      open: false,
      status: "idle",
      failure: null,
      questionKey: "attempt:q1",
      toggle: vi.fn(),
      prefetch: vi.fn(),
      transfer: vi.fn(async () => ({ status: "added", message: "Added.", focusRowId: "1" })),
    }),
  };
});

let restore = () => {};
beforeEach(() => {
  restore = installDomStubs();
  transferSelection.resetForTests();
});
afterEach(() => restore());

const names = async () =>
  (await screen.findAllByRole("button", { name: /^Transfer to Calculator: / })).map((b) =>
    b.getAttribute("aria-label")
  );
const stem = (text: string) =>
  render(<MathText calculator serializedFunctionLines equationLines text={text} />);

it("keeps both buttons beside italic and underline markers", async () => {
  stem("If \\(y = 3x + 2\\) <i>and</i> \\(x = 1\\), is <u>\\(y\\) + 4</u> above 5?");
  expect(await names()).toEqual([
    "Transfer to Calculator: y = 3x + 2",
    "Transfer to Calculator: x = 1",
    "Transfer to Calculator: y + 4",
  ]);
});

it("keeps the button when a line starts with a spaced minus", async () => {
  stem("Solve the equation.\n- 3 + \\(x\\) = 4");
  expect(await names()).toEqual(["Transfer to Calculator: -3 + x = 4"]);
});

it("draws a stem's sentence as one flowing line when its source broke it mid-sentence", () => {
  const { container } = stem(
    "\\(F(t) = 4{,}000(1.25)^{t}\\)\nThe function gives the number of fish in a pond \\(t\\) weeks after a\ncount began. The number is estimated to grow by\n25% every \\(d\\) days."
  );
  const words = container.textContent ?? "";
  expect(words).toMatch(/weeks after a count began/);
  expect(words).toMatch(/grow by 25% every/);
});
