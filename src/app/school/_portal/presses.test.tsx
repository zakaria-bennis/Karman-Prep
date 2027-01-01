// @vitest-environment jsdom
// What a press in the school portal does besides its work: it asks where there is no way back, it is not
// taken twice, it says what it did, and the keyboard keeps its place.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({
  nudge: vi.fn(),
  move: vi.fn(),
  zoom: vi.fn(),
  due: vi.fn(),
  end: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/school",
}));
vi.mock("../actions", () => ({
  nudgeStudents: calls.nudge,
  moveStudent: calls.move,
  changeDue: calls.due,
  cancelAssignment: vi.fn(),
  saveMeeting: calls.zoom,
}));
vi.mock("../practice-actions", () => ({ endPractice: calls.end, practiceNow: vi.fn() }));

import { AssignmentTools } from "./AssignmentTools";
import { Ask } from "./Ask";
import { MoveStudent } from "./MoveStudent";
import { HomeworkOut, NeedsYou } from "./NeedsYou";
import { PracticeWatch } from "./PracticeWatch";
import { Told } from "./Told";
import { useKeepFocus } from "./useKeepFocus";
import { ZoomForm } from "./ZoomForm";

/** Long enough for the same finger to have left: what opened under it takes a press now. */
const later = () => act(() => new Promise((r) => setTimeout(r, 420)));
beforeEach(() => {
  for (const c of Object.values(calls))
    c.mockReset().mockResolvedValue({ ok: true, message: "Done." });
});
afterEach(cleanup);
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const told = () => document.querySelector("[data-told]")?.textContent;

it("Nudge all asks first, with the number, and sends every class in one request", async () => {
  const to = Array.from({ length: 73 }, (_, c) => ({
    classId: `c${c}`,
    seatIds: Array.from({ length: 25 }, (_, i) => `${c}-${i}`),
  }));
  render(<NeedsYou rows={[]} quiet={{ count: 1825, to }} />);
  press("Nudge all");
  expect(calls.nudge).not.toHaveBeenCalled();
  expect(screen.getByRole("dialog", { name: "Nudge 1,825 students?" })).toBeTruthy();
  await later();
  press("Send the nudge");
  await waitFor(() => expect(screen.getByRole("button", { name: "Nudged" })).toBeDisabled());
  expect(calls.nudge).toHaveBeenCalledExactlyOnceWith({ to, assignmentId: null });
});

it("End asks before it ends the whole class's practice; Results, once the time is up, does not", async () => {
  const about = { classId: "c", className: "Period 2", practiceId: "p", title: "Percentages" };
  render(<PracticeWatch {...about} first={[]} left={600_000} />);
  press("End");
  expect(calls.end).not.toHaveBeenCalled();
  await later();
  press("End practice");
  await waitFor(() => expect(calls.end).toHaveBeenCalledTimes(1));
  cleanup();
  calls.end.mockResolvedValue({ ok: true, message: "Practice ended." });
  render(
    <Told>
      <PracticeWatch {...about} first={[]} left={-1} />
    </Told>
  );
  press("Results");
  expect(calls.end).toHaveBeenCalledTimes(2);
  // the page that comes has the same heading: that it is over is said
  await waitFor(() => expect(told()).toBe("Practice ended."));
});

const question = (run: () => Promise<{ ok: true; message: string }>) => (
  <Ask
    title="Open it again?"
    yes="Open again"
    act={run}
    trigger={(ask) => <i onClick={ask}>Ask</i>}
  >
    It opens.
  </Ask>
);
it("the second press of a double press neither answers a question nor shuts it", async () => {
  const run = vi.fn(async () => ({ ok: true as const, message: "" }));
  render(question(run));
  fireEvent.click(screen.getByText("Ask"));
  const veil = () => screen.getByRole("dialog").previousElementSibling!;
  fireEvent.click(veil());
  press("Open again");
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect(run).not.toHaveBeenCalled();
  // it looks as if it waits, and wakes by itself
  const yes = screen.getByRole("button", { name: "Open again" });
  expect(yes.ariaDisabled).toBe("true");
  await later();
  expect(yes.ariaDisabled).toBeNull();
  fireEvent.click(veil());
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("two taps before the page has drawn again are one press", async () => {
  render(question(calls.move));
  fireEvent.click(screen.getByText("Ask"));
  await later();
  const yes = screen.getByRole("button", { name: "Open again" });
  act(() => {
    yes.click();
    yes.click();
  });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(calls.move).toHaveBeenCalledTimes(1);
});

it("a move and a new date are said at the foot of the page", async () => {
  calls.move.mockResolvedValue({ ok: true, message: "Moved to Period 5." });
  calls.due.mockResolvedValue({ ok: true, message: "Saved." });
  render(
    <Told>
      <MoveStudent
        seatId="s"
        name="Ana Park"
        from="Period 2"
        to={[
          { id: "c5", name: "Period 5, 12 students" },
          { id: "c6", name: "Period 5, 1 student" },
        ]}
        after={() => {}}
      />
      <AssignmentTools
        assignmentId="a"
        title="Ratios"
        dueOn="2027-01-08"
        today="2027-01-01"
        lastDay="2027-06-30"
      />
    </Told>
  );
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  press("Move");
  // all of the name: another Ana may sit beside her
  expect(screen.getByRole("dialog", { name: "Move Ana Park" })).toBeTruthy();
  await later();
  press("Period 5, 12 students");
  await waitFor(() => expect(told()).toBe("Moved to Period 5."));
  press("Change the date");
  fireEvent.change(screen.getByLabelText("Due"), { target: { value: "2027-01-09" } });
  // a day that is past is not sent, and the button says why
  fireEvent.change(screen.getByLabelText("Due"), { target: { value: "2026-12-30" } });
  expect(screen.getByRole("button", { name: "Pick a later day" })).toBeDisabled();
  // a day after the school's last one is said before it is saved
  const late = /after your school's last day/;
  expect(screen.queryByText(late)).toBeNull();
  fireEvent.change(screen.getByLabelText("Due"), { target: { value: "2027-08-15" } });
  expect(screen.getByText(late)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Due"), { target: { value: "2027-01-09" } });
  press("Save");
  await waitFor(() => expect(told()).toBe("Saved."));
});

it("the keyboard goes to what is nearest when its button goes, and to the page's name on a new page", async () => {
  function Page() {
    useKeepFocus();
    const [at, setAt] = useState(0);
    return (
      <main>
        {at < 2 ? (
          <div>
            <h1>Teachers</h1>
            <ul aria-label="Invited">
              {at < 1 && (
                <li>
                  <button onClick={() => setAt(1)}>Cancel</button>
                </li>
              )}
              <li>
                <button onClick={() => setAt(2)}>Next</button>
              </li>
            </ul>
          </div>
        ) : (
          <section>
            <h1>Classes</h1>
          </section>
        )}
      </main>
    );
  }
  render(<Page />);
  for (const [name, next] of [
    ["Cancel", () => screen.getByRole("list")],
    ["Next", () => screen.getByRole("heading", { name: "Classes" })],
  ] as const) {
    const b = screen.getByRole("button", { name });
    b.focus();
    fireEvent.click(b);
    await waitFor(() => expect(document.activeElement).toBe(next()));
  }
});

it("the way to all the homework promises no number that its page counts another way", () => {
  const piece = { kind: "skill_practice", line: "Due Jan 8", done: 1, of: 3, late: false };
  const pieces = Array.from({ length: 6 }, (_, i) => ({
    ...piece,
    id: `${i}`,
    title: `Work ${i}`,
  }));
  render(<HomeworkOut pieces={pieces as never} />);
  expect(screen.getByRole("link", { name: /all/i }).textContent).toBe("See all");
});

it("a Zoom link with no day says what Save waits for", () => {
  render(<ZoomForm classId="c" meeting={null} />);
  const link = screen.getByLabelText("Zoom link");
  fireEvent.change(link, { target: { value: "https://zoom.us/j/1" } });
  expect(screen.getByRole("button", { name: "Pick a day" })).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox", { name: "Monday" }));
  expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
});

it("taking the Zoom link away asks first, and says what it did", async () => {
  calls.zoom.mockResolvedValue({ ok: true, message: "The link is gone." });
  const meeting = {
    url: "https://zoom.us/j/1",
    days: [1],
    at: "15:00",
    minutes: 45,
    zone: "America/Chicago",
  };
  render(
    <Told>
      <ZoomForm classId="c" meeting={meeting} />
    </Told>
  );
  press("Take the link away");
  expect(calls.zoom).not.toHaveBeenCalled();
  await later();
  press("Take it away");
  await waitFor(() => expect(told()).toBe("The link is gone."));
  expect(calls.zoom).toHaveBeenCalledExactlyOnceWith({ classId: "c", meeting: null });
  expect(screen.getByLabelText("Zoom link")).toHaveValue("");
});

it("a move that did not go through says so below the classes, where it is in sight", async () => {
  calls.move.mockResolvedValue({ ok: false, message: "Reload the page." });
  const to = Array.from({ length: 46 }, (_, i) => ({ id: `c${i}`, name: `Class ${i}` }));
  render(<MoveStudent seatId="s" name="Ana Park" from="Period 2" to={to} after={() => {}} />);
  press("Move");
  await later();
  press("Class 7");
  const said = await screen.findByText("Reload the page.");
  expect(said.closest("[data-sheet-foot]")).toBeTruthy();
});

it("a slipping student's button promises more about them, not their work", () => {
  const row = { seatId: "s", classId: "c", name: "Ana Park", why: "", nudged: null };
  render(<NeedsYou rows={[{ ...row, act: "see" }]} quiet={null} />);
  expect(screen.getByRole("link", { name: "See more about Ana Park" }).textContent).toBe(
    "See more"
  );
});
