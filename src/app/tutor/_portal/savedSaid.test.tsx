// @vitest-environment jsdom
// What is saved and closes or goes away at once is said to a screen reader, and only while it is news. The dev
// sample's own student.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sampleStudent, sampleTutor } from "@/app/dev/tutor-tour/sample";

const NOW = Date.now();
vi.mock("server-only", () => ({}));
vi.mock("./away-actions", () => ({ actionSetAway: async () => ({ ok: true }) }));
vi.mock("./actions", () => ({ actionCancelHomework: async () => ({ ok: true }) }));
vi.mock("./teach-actions", () => ({
  actionSaveStudentDates: async () => ({ ok: true, value: { chosen: [] } }),
}));
vi.mock("./dishonesty-actions", () => ({
  actionDishonesty: async () => ({
    ok: true,
    value: { name: "Ana Ruiz", lines: ["One line"], findings: [], dismissed: [], latest: "x" },
  }),
  actionDismissDishonesty: async () => ({ ok: true }),
}));
vi.mock("./OwnSession", () => ({ JoinNext: () => null }));
vi.mock("./StartZoom", () => ({ StartZoom: () => null }));
vi.mock("./useQuietRefresh", () => ({ useQuietRefresh: () => () => {} }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ ...sampleTutor(NOW, false), readOnly: false }),
}));

import { Away } from "./Away";
import { Dishonesty } from "./Dishonesty";
import { HomeworkList } from "./HomeworkList";
import { Said, say } from "./keptFocus";
import { StudentFacts } from "./StudentFacts";

const show = (of: ReactNode) =>
  act(
    async () =>
      void render(
        <>
          {of}
          <div data-testid="said">
            <Said />
          </div>
        </>
      )
  );
const said = () => screen.getByTestId("said").textContent;
const press = (name: string | RegExp) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));

beforeEach(() =>
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }))
);
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("a student marked as away, and one who is back", async () => {
  const of = { ...sampleTutor(NOW, false).students[0], first: "Ana", away: null };
  await show(<Away of={of} />);
  await press("Mark away");
  fireEvent.change(screen.getByLabelText("Back on"), { target: { value: "2027-01-09" } });
  await press("Mark as away");
  expect(said()).toBe("Ana: Away until Jan 9.");
  cleanup();
  await show(<Away of={{ ...of, away: "2027-01-09" }} />);
  await press("They're back");
  expect(said()).toBe("Ana is back.");
});

it("the SAT dates, a flag that is not an issue, and homework taken back", async () => {
  const v = sampleStudent(NOW, false);
  const none = () => {};
  await show(
    <StudentFacts v={v} sat={v.sat.offered.slice(0, 1)} onSat={none} onGo={none} onAdd={none} />
  );
  await press(/^(Change|Set a date)$/);
  await press("Save");
  expect(said()).toBe("SAT dates saved.");
  cleanup();
  await show(<Dishonesty clerkId="c1" cohortId={null} />);
  await press("Not an issue");
  expect(said()).toBe("Marked as not an issue.");
  cleanup();
  const row = { ...v.homework[0], title: "Exam 4", state: "open", mine: true };
  await show(<HomeworkList rows={[row as never]} readOnly={false} onChanged={none} />);
  await press("Take back Exam 4");
  expect(said()).toBe("Exam 4 taken back.");
});

it("is gone after a while, so a later page does not have it", async () => {
  vi.useFakeTimers();
  await show(null);
  act(() => say("Session canceled."));
  expect(said()).toBe("Session canceled.");
  act(() => void vi.advanceTimersByTime(11_000));
  expect(said()).toBe("");
});
