// @vitest-environment jsdom
// Small things on the tutor's lists: a skill is added from the keyboard, a slipping student who never practiced
// reads as a sentence, and the word that homework was assigned comes into sight. Invented names only.
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ readOnly: false }),
}));
vi.mock("./pause-actions", () => ({ actionSeeWarning: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import { Stamped } from "./AssignParts";
import { TeachList } from "./TeachList";
import { Slipping } from "./Urgent";

afterEach(cleanup);

it("adds the skill the arrows and Enter chose, and Enter in the field adds the first found", () => {
  const save = vi.fn();
  render(
    <TeachList
      title="Next lesson"
      items={[]}
      plan={[]}
      save={save}
      readOnly={false}
      error={null}
      empty={{ title: "Nothing yet", line: "" }}
    />
  );
  const field = screen.getByRole("searchbox");
  field.focus();
  fireEvent.keyDown(field, { key: "Enter" });
  expect(save).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: "circle" } });
  const [first, second] = screen.getAllByRole("button");
  fireEvent.keyDown(field, { key: "ArrowDown" });
  expect(first).toHaveFocus();
  fireEvent.keyDown(first, { key: "ArrowDown" });
  expect(second).toHaveFocus();
  fireEvent.keyDown(second, { key: "ArrowUp" });
  fireEvent.keyDown(first, { key: "ArrowUp" });
  expect(field).toHaveFocus();
  const name = first.querySelector("b")!.textContent;
  fireEvent.keyDown(field, { key: "Enter" });
  expect(save).toHaveBeenCalledWith([expect.objectContaining({ skill: name, covered: false })]);
});

it("says a slipping student has not practiced yet", () => {
  const ana = { id: "u1", clerkId: "c1", name: "Ana Test", first: "Ana", slip: "quiet" };
  render(
    <Slipping of={[{ ...ana, lastActive: null }] as never} now={Date.now()} onOpen={vi.fn()} />
  );
  fireEvent.click(screen.getByRole("button", { name: /Ana is slipping/ }));
  expect(screen.getByText(/No practice yet/)).toBeInTheDocument();
  expect(screen.queryByText(/Last practice/)).toBeNull();
});

it("brings the word that homework was assigned into sight", () => {
  const real = Element.prototype.scrollIntoView;
  const shown: Element[] = [];
  Element.prototype.scrollIntoView = function () {
    shown.push(this);
  };
  try {
    render(<Stamped title="Assigned" lines={["To the whole class"]} onMore={vi.fn()} />);
    expect(shown.at(-1)).toHaveTextContent("To the whole class");
  } finally {
    Element.prototype.scrollIntoView = real;
  }
});
