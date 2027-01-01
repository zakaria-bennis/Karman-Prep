// @vitest-environment jsdom
// Each box over the page has the keyboard as it opens, keeps Tab inside, and gives it back to what opened it.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState, type ReactElement } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("gsap", () => ({
  default: {
    to: vi.fn(),
    fromTo: vi.fn(),
    timeline: () => ({ fromTo: vi.fn().mockReturnThis(), kill: vi.fn() }),
  },
}));
vi.mock("@/lib/portal/sittings-actions", () => ({}));
vi.mock("@/lib/portal/settings-actions", () => ({ actionSaveTest: vi.fn() }));
vi.mock("@/lib/portal/welcome-actions", () => ({ actionWelcomed: vi.fn() }));
vi.mock("@/components/score-report/EntryStep", () => ({ default: () => null }));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ isLoaded: false, userId: null }) }));
vi.mock("./HomeworkBuddy", () => ({ Buddy: () => null }));
vi.mock("./homeworkMotion", () => ({ calm: () => true }));
vi.mock("./scheduleMotion", () => ({ press: vi.fn(), useCount: (v: number) => v }));

import { QuestionPicker, QuestionView } from "./ChatQuestions";
import Entry from "./Entry";
import Pay from "./SchedulePay";
import Welcome from "./Welcome";

const q = {
  skill: "Words in context",
  section: "Reading and Writing" as const,
  from: "Daily 10, Dec 2",
  prompt: "Which choice fits?",
  choices: ["one", "two"],
  flagged: false,
};
const entry = { hasScore: false, placementDue: null, placementOpen: true } as never;

function Page({ box }: { box: (close: () => void) => ReactElement }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Opens it</button>
      {open && box(() => setOpen(false))}
    </>
  );
}
const draw = (box: (close: () => void) => ReactElement) => {
  const shell = document.body.appendChild(document.createElement("div"));
  shell.className = "kp-shell";
  render(<Page box={box} />, { container: shell });
  const opener = screen.getByRole("button", { name: "Opens it" });
  opener.focus();
  fireEvent.click(opener);
  return opener;
};
const tab = (shiftKey = false) =>
  fireEvent.keyDown(document.activeElement!, { key: "Tab", shiftKey });

beforeEach(() => {
  const media = { matches: false, addEventListener: () => {}, removeEventListener: () => {} };
  vi.stubGlobal("matchMedia", () => media);
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

it.each([
  ["Add hours", (close: () => void) => <Pay onPaid={() => {}} onClose={close} />],
  ["Your questions", (close: () => void) => <QuestionPicker onPick={close} onLeave={close} />],
  ["Words in context", (close: () => void) => <QuestionView q={q} onLeave={close} />],
])("%s has the keyboard, keeps it, and gives it back", (name, box) => {
  const opener = draw(box);
  const dialog = screen.getByRole("dialog", { name });
  expect(dialog).toHaveFocus();
  tab(true);
  const last = document.activeElement;
  expect(dialog).toContainElement(last as HTMLElement);
  expect(dialog).not.toHaveFocus();
  tab();
  expect(dialog).toContainElement(document.activeElement as HTMLElement);
  act(() => void fireEvent.keyDown(window, { key: "Escape" }));
  expect(dialog).not.toBeInTheDocument();
  expect(opener).toHaveFocus();
});

it("Add hours has a Close button", () => {
  const opener = draw((close) => <Pay onPaid={() => {}} onClose={close} />);
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(opener).toHaveFocus();
});

it.each([
  ["the welcome", (close: () => void) => <Welcome paid={false} onDone={close} />],
  ["the way in", (close: () => void) => <Entry entry={entry} onDone={close} />],
])("%s has the keyboard as it opens", (_, box) => {
  draw(box);
  expect(screen.getByRole("dialog")).toHaveFocus();
});
