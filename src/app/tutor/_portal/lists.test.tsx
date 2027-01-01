// @vitest-environment jsdom
// Small things on the tutor's lists: a skill is added from the keyboard, a slipping student who never practiced
// reads as a sentence, and the word that homework was assigned comes into sight. Invented names only.
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ readOnly: false }),
}));
vi.mock("./pause-actions", () => ({ actionSeeWarning: vi.fn() }));

import { Stamped } from "./AssignParts";
import { Said } from "./keptFocus";
import { TeachList } from "./TeachList";
import { Slipping, Urgent } from "./Urgent";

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

it("says the list has opened, closes it with Escape, and keeps the keyboard on the field once one is chosen", () => {
  render(
    <>
      <TeachList
        title="Next lesson"
        items={[{ name: "Circle equations", section: "Math", says: "Careless" }]}
        plan={[]}
        save={vi.fn()}
        readOnly={false}
        error={null}
        empty={{ title: "Nothing yet", line: "" }}
      />
      <Said />
    </>
  );
  const field = screen.getByRole("searchbox");
  const listed = () => screen.queryByRole("button", { name: /Circle equations/ });
  const said = () => screen.getByRole("status").textContent;
  act(() => field.focus());
  expect(said()).toBe("1 skill listed. Down arrow to choose.");
  act(() => listed()!.focus());
  fireEvent.keyDown(listed()!, { key: "Escape" });
  expect(listed()).toBeNull();
  expect(field).toHaveFocus();
  fireEvent.keyDown(field, { key: "ArrowDown" });
  fireEvent.click(listed()!);
  expect(listed()).toBeNull();
  expect(field).toHaveFocus();
  expect(said()).toBe("Circle equations added.");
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

it("older classes without attendance are one line, which opens each to be taken", () => {
  const onDo = vi.fn();
  const owed = [3, 7, 10].map((day) => ({
    id: `attend k${day}`,
    kind: "owed",
    session: { id: `k${day}`, who: "Saturday class", start: new Date(2026, 11, day, 16) },
  }));
  render(
    <Urgent
      {...{ tasks: owed as never, bright: true, busy: null, problem: null, onDo }}
      now={new Date(2026, 11, 31, 12).getTime()}
      onPage={vi.fn()}
      hold={vi.fn()}
    />
  );
  expect(screen.getByText("Dec 3, Dec 7 and Dec 10")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Open: Attendance for 3 classes" }));
  fireEvent.click(screen.getByRole("button", { name: "Take: Attendance, Saturday class, Dec 7" }));
  expect(onDo).toHaveBeenCalledWith(owed[1]);
});

it("goes on to the first row Show all brings", async () => {
  const tasks = [20, 21, 22, 23, 24, 25, 26].map((day) => ({
    id: `a${day}`,
    kind: "attend",
    session: { id: `k${day}`, who: "Class", start: new Date(2026, 11, day, 16).toISOString() },
  }));
  render(
    <Urgent
      {...{ tasks: tasks as never, bright: true, busy: null, problem: null, onDo: vi.fn() }}
      now={new Date(2026, 11, 31, 12).getTime()}
      onPage={vi.fn()}
      hold={vi.fn()}
    />
  );
  const all = screen.getByRole("button", { name: "Show all 7" });
  all.focus();
  fireEvent.click(all);
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Take: Attendance, Class, Dec 25" })).toHaveFocus()
  );
  const fewer = screen.getByRole("button", { name: "Show fewer" });
  fewer.focus();
  fireEvent.click(fewer);
  await new Promise((r) => setTimeout(r, 40));
  expect(fewer).toHaveFocus();
});

it("tells one class's attendance from another's by the day", () => {
  const session = (id: string, day: number) => ({
    id,
    who: "Saturday class",
    start: new Date(2026, 11, day, 16).toISOString(),
  });
  render(
    <Urgent
      tasks={
        [25, 28].map((day) => ({
          id: `a${day}`,
          kind: "attend",
          session: session(`k${day}`, day),
        })) as never
      }
      bright
      now={new Date(2026, 11, 31, 12).getTime()}
      busy={null}
      problem={null}
      onDo={vi.fn()}
      onPage={vi.fn()}
      hold={vi.fn()}
    />
  );
  for (const day of ["Dec 25", "Dec 28"])
    expect(
      screen.getByRole("button", { name: `Take: Attendance, Saturday class, ${day}` })
    ).toBeInTheDocument();
});
