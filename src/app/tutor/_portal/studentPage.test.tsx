// @vitest-environment jsdom
// What a tutor changes on a student's page is still there after looking at another view, or opening Assign and
// coming back: the page was read before the change. The dev sample's own student.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { sampleStudent, sampleTutor } from "@/app/dev/tutor-tour/sample";

const NOW = Date.now();
const v = { ...sampleStudent(NOW, false), myNote: "Old note" };
const tutor = sampleTutor(NOW, false);
const h = vi.hoisted(() => ({ view: vi.fn(), note: vi.fn(), plan: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("./askStudent", () => ({ askStudent: h.view }));
vi.mock("./teach-actions", () => ({ actionSaveNote: h.note, actionSaveStudentDates: vi.fn() }));
vi.mock("./plan-actions", () => ({ actionSavePlan: h.plan }));
vi.mock("./Away", () => ({ Away: () => null }));
vi.mock("./Dishonesty", () => ({ Dishonesty: () => null }));
vi.mock("./ChatPause", () => ({ ChatPause: () => null }));
vi.mock("./CodeStatus", () => ({ CodeStatus: () => null }));
vi.mock("./OwnSession", () => ({ AddSession: () => null, JoinNext: () => null }));
vi.mock("./HomeworkList", () => ({ HomeworkList: () => null }));
vi.mock("./Assign", () => ({
  default: ({ back }: { back: { go: () => void } }) => <button onClick={back.go}>Back</button>,
}));
// the facts and the teaching list stand in as what they hold, and a press that changes it
vi.mock("./StudentFacts", () => ({
  StudentFacts: ({ sat, onSat }: { sat: string[]; onSat: (days: string[]) => void }) => (
    <button onClick={() => onSat(["2027-06-05"])}>SAT {sat.join()}</button>
  ),
}));
vi.mock("./TeachList", () => ({
  Blank: () => null,
  TeachList: ({
    plan,
    save,
    children,
  }: {
    plan: { skill: string }[];
    save: (p: { skill: string }[]) => void;
    children: React.ReactNode;
  }) => (
    <>
      <button onClick={() => save([{ skill: "Transitions" }])}>
        Plan {plan.map((p) => p.skill).join()}
      </button>
      {children}
    </>
  ),
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ ...tutor, readOnly: false }),
}));

import StudentPage from "./StudentPage";

const press = (name: string | RegExp, role = "button") =>
  act(async () => void fireEvent.click(screen.getAllByRole(role, { name })[0]));

beforeEach(async () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  h.view.mockResolvedValue({ ok: true, value: v });
  h.note.mockResolvedValue({ ok: true });
  h.plan.mockResolvedValue({ ok: true });
  await act(async () => void render(<StudentPage clerkId={v.clerkId} onGo={() => {}} />));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("Start session opens the one that was ended, while its time is not past", async () => {
  const go = vi.fn();
  cleanup();
  h.view.mockResolvedValue({ ok: true, value: { ...v, track: "private", ended: "b-ended" } });
  await act(async () => void render(<StudentPage clerkId={v.clerkId} onGo={go} />));
  await press("Start session");
  expect(go).toHaveBeenCalledWith({ student: v.clerkId, session: "b-ended" });
});

const away = {
  "another view": async () => {
    await press("Skills", "radio");
    await press("Plan", "radio");
  },
  Assign: async () => {
    await press(/^(Assign|Set as homework)$/);
    await press("Back");
  },
};

it.each(Object.entries(away))("keeps what was changed after %s", async (_, look) => {
  const box = () => screen.getByRole<HTMLTextAreaElement>("textbox");
  fireEvent.change(box(), { target: { value: "New note" } });
  await act(async () => void fireEvent.blur(box()));
  expect(h.note).toHaveBeenCalledWith({ studentClerkId: v.clerkId, body: "New note" });
  await press(/^Plan .|^Plan $/);
  await press(/^SAT/);
  await look();
  expect(box()).toHaveValue("New note");
  expect(screen.getByRole("button", { name: "Plan Transitions" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "SAT 2027-06-05" })).toBeInTheDocument();
});

/** The page of a Private student, opened on Statuses or Skills. */
const openOn = async (view: string, more: object) => {
  cleanup();
  h.view.mockResolvedValue({ ok: true, value: { ...v, track: "private", ...more } });
  await act(async () => void render(<StudentPage clerkId={v.clerkId} onGo={() => {}} />));
  await press(view, "radio");
};

it("a status still owed has the day its session began, also when it ended past midnight", async () => {
  const start = new Date();
  start.setDate(start.getDate() - 9);
  start.setHours(23, 0, 0, 0);
  const notesDue = [
    {
      id: "b1",
      start: start.toISOString(),
      end: new Date(start.getTime() + 3_600_000).toISOString(),
    },
  ];
  await openOn("Statuses", { notesDue });
  const day = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  expect(screen.getByText(`Session ${day}`)).toBeInTheDocument();
});

it("a group's summary counts the skills in progress apart from those not started, as its list does", async () => {
  const [one, two] = SKILLS72.filter((k) => k.domain === "Algebra");
  const at = (level: number, tried = true) => ({ level, tried, questions: 1 });
  await openOn("Skills", { skills: { [one.name]: at(0), [two.name]: at(3) } });
  const group = screen.getByRole("region", { name: /^Algebra/ });
  const left = SKILLS72.filter((k) => k.domain === "Algebra").length - 2;
  expect(within(group).getAllByRole("img")[0]).toHaveAccessibleName(
    `0 Platinum, 1 Gold, 0 Silver, 0 Bronze, 1 In progress, ${left} Not started`
  );
});
