// @vitest-environment jsdom
// The three hints in the quiz screen: one more with each press, under the answers; every press counted; a
// press that did not go through can be made again; and none once the answer is in. Invented text.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { HintsGiven } from "@/lib/hints/hints";
import { modeFor } from "@/lib/quiz/mode";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { HintButton } from "./HintButton";
import { HintCard } from "./HintCard";
import { useHints } from "./use-hints";

vi.mock("../motion", () => ({ useShellMotion: () => ({ reduced: true }) }));

const q = { id: "q1", hint: "Look at the pears." } as StudentQuizQuestion;
const THREE: HintsGiven = {
  taken: 1,
  hints: ["Look at the pears.", "They are on the left.", "Count them twice."].map((say) => ({
    say,
    spots: [],
  })),
};
const onHint = vi.fn<(id: string, count: number) => Promise<HintsGiven | null>>();
const onFail = vi.fn();
type Props = {
  review?: StudentQuizReview;
  opened?: Record<string, HintsGiven>;
  mode?: ReturnType<typeof modeFor>;
};
function Screen({ review, opened, mode = modeFor("skill", { hasTutor: false }) }: Props) {
  const hints = useHints({ q, mode, review, opened, onHint, onFail });
  if (!hints) return <p>no hints</p>;
  return (
    <>
      {hints.open.length > 0 && <HintCard hints={hints} />}
      <HintButton hints={hints} />
    </>
  );
}
const press = async () => {
  await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Hint" })));
};
const shown = () => screen.queryAllByRole("status").map((p) => p.textContent);

beforeEach(() => {
  onHint.mockReset().mockResolvedValue(THREE);
  onFail.mockReset();
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

it("opens one more with each press, and rests after the last", async () => {
  render(<Screen />);
  expect(shown()).toEqual([]);
  await press();
  expect(shown()).toEqual(["Look at the pears."]);
  await press();
  await press();
  expect(shown()).toHaveLength(3);
  await press();
  expect(onHint.mock.calls).toEqual([
    ["q1", 1],
    ["q1", 2],
    ["q1", 3],
  ]);
  expect(screen.getByRole("button", { name: "Hint" }).getAttribute("aria-disabled")).toBe("true");
});

it("the first is there without a connection; a later one that did not come can be asked for again", async () => {
  onHint.mockResolvedValue(null);
  render(<Screen />);
  await press();
  expect(shown()).toEqual(["Look at the pears."]);
  expect(onFail).not.toHaveBeenCalled();
  await press();
  expect(onFail).toHaveBeenCalledOnce();
  onHint.mockResolvedValue(THREE);
  await press();
  expect(shown()).toHaveLength(2);
});

it("those open before a reload are open again", () => {
  render(<Screen opened={{ q1: { ...THREE, taken: 2 } }} />);
  expect(shown()).toHaveLength(2);
  expect(onHint).not.toHaveBeenCalled();
});

it("brings each new hint into sight without motion too, the first one as well, and one seen before never", async () => {
  const scroll = vi.fn();
  Element.prototype.scrollIntoView = scroll;
  render(<Screen />);
  await press();
  expect(scroll).toHaveBeenCalled();
  scroll.mockClear();
  await press();
  expect(scroll).toHaveBeenCalled();
  cleanup();
  scroll.mockClear();
  render(<Screen opened={{ q1: { ...THREE, taken: 2 } }} />);
  expect(scroll).not.toHaveBeenCalled();
});

it("none once the answer is in, and none where hints are off", () => {
  const { rerender } = render(<Screen review={{} as StudentQuizReview} />);
  expect(screen.getByText("no hints")).toBeTruthy();
  rerender(<Screen mode={modeFor("daily", { hasTutor: false })} />);
  expect(screen.getByText("no hints")).toBeTruthy();
});
