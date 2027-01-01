// @vitest-environment jsdom
// The mistake set's own button says what it does: a set half done goes on, and says how far it is.
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("./portalData", () => ({ useSkills: () => ({ "Reading and Writing": [], Math: [] }) }));
import { MistakeSet } from "./MistakeSet";

const draw = (props: Partial<Parameters<typeof MistakeSet>[0]>) =>
  render(<MistakeSet left={12} older={0} fixed={0} skills={[]} onStart={() => {}} {...props} />);

it("says Keep going on one left half way", () => {
  draw({ begun: { answered: 3, total: 10 } });
  expect(screen.getByText("3 of 10 done")).toBeVisible();
  expect(screen.getByRole("button", { name: "Keep going with the mistake set" })).toHaveTextContent(
    "Keep going"
  );
});

it("says Upgrade when the free questions are used, whatever was begun", () => {
  draw({ begun: { answered: 3, total: 10 }, locked: true });
  expect(screen.getByRole("button", { name: /^Upgrade/ })).toBeVisible();
  expect(screen.queryByText("3 of 10 done")).toBeNull();
});

it("with nothing to fix, a Daily 10 half done goes on too", () => {
  draw({ left: 0, onDaily: () => {}, dailyBegun: true });
  expect(screen.getByRole("button", { name: "Keep going with the Daily 10" })).toBeVisible();
});
