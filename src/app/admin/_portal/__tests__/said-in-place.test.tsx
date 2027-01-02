// @vitest-environment jsdom
// The classes' and the person page's small controls say what they do, and say what went wrong where he is looking.
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  add: vi.fn(),
  setup: vi.fn(),
  days: vi.fn(),
  off: vi.fn(),
  move: vi.fn(),
  tag: vi.fn(),
  stage: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("../../people/actions", () => ({ placeInClass: vi.fn(), takeOutOfClass: vi.fn() }));
vi.mock("../../people/start-actions", () => ({ actionVoidStart: vi.fn() }));
vi.mock("../../cohorts/class-actions", () => ({
  addByEmail: m.add,
  setSetupDone: m.setup,
  bringBack: vi.fn(),
  closeClass: vi.fn(),
  createClass: vi.fn(),
  saveClass: vi.fn(),
}));
vi.mock("../../cohorts/day-actions", () => ({
  addClassDays: m.days,
  callOffClassDay: m.off,
  moveClassDay: m.move,
}));
vi.mock("../../crm/actions", () => ({
  crmAddTag: m.tag,
  crmSetStage: m.stage,
  crmAddNote: vi.fn(),
  crmAddTask: vi.fn(),
  crmDeleteNote: vi.fn(),
  crmRemoveTag: vi.fn(),
  crmSetOwner: vi.fn(),
  crmSetTaskDone: vi.fn(),
}));
import { AddStudent, SetupToggle } from "../../cohorts/ClassControls";
import { AddDays, ChangeDay, ClassDays } from "../../cohorts/ClassDays";
import { StagePicker, Tags } from "../../crm/[id]/Editors";
import { StartVoid } from "../../people/[id]/StartVoid";
import { DOUBLE_MS } from "../client";
import { sheetGone } from "@/test/until";
import { sayYes } from "./say-yes";

const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
/** The next press is a second one, not the other half of a double press. */
const aMomentLater = () => {
  const now = Date.now.bind(Date);
  vi.spyOn(Date, "now").mockImplementation(() => now() + DOUBLE_MS + 1);
};
/** Named so, and not still switched off by the press before. */
const ready = (name: string) => waitFor(() => expect(button(name).disabled).toBe(false));
beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("adding a student by email", () => {
  const draw = (full = false) => render(<AddStudent cohortId="c" name="Tuesday" full={full} />);
  const type = (email: string) =>
    fireEvent.change(screen.getByLabelText("Add a student by email"), { target: { value: email } });
  const told = { ok: false, error: "Nobody was placed yet." };

  it("says the class is full in place of the field", () => {
    draw(true);
    expect(screen.getByText(/This class is full/)).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("asks who and what before it places them, and a no places nobody", async () => {
    m.add.mockResolvedValue({ ...told, ask: { name: "Maya Reed", from: "" } });
    draw();
    type("maya@example.com");
    press("Add");
    await screen.findByRole("dialog", { name: "Place Maya Reed in Tuesday?" });
    expect(screen.getByText("They are emailed about the class.")).toBeTruthy();
    expect(m.add).toHaveBeenLastCalledWith({ cohortId: "c", email: "maya@example.com" });
    press("Not now");
    await sheetGone();
    await ready("Add");
    press("Add");
    m.add.mockResolvedValue({ ok: true });
    await sayYes("Place Maya Reed in Tuesday?", "Place them");
    await waitFor(() => expect(m.add.mock.lastCall![0].told).toBe(""));
    expect(m.add).toHaveBeenCalledTimes(3);
  });

  it("names the class they would leave, and asks again when that has changed", async () => {
    m.add
      .mockResolvedValueOnce({ ...told, ask: { name: "Maya Reed", from: "Monday" } })
      .mockResolvedValueOnce({ ...told, ask: { name: "Maya Reed", from: "Friday" } })
      .mockResolvedValue({ ok: true });
    draw();
    type("maya@example.com");
    press("Add");
    await screen.findByText("They leave Monday, and are emailed about the new class.");
    await sayYes("Move Maya Reed to Tuesday?", "Move them");
    await screen.findByText("They leave Friday, and are emailed about the new class.");
    expect(m.add.mock.lastCall![0].told).toBe("Monday");
    await sayYes("Move Maya Reed to Tuesday?", "Move them");
    await waitFor(() => expect(m.add.mock.lastCall![0].told).toBe("Friday"));
  });
});

describe("whether a class is set up", () => {
  it("cannot be marked with no class day", () => {
    render(<SetupToggle cohortId="c" done={false} days={0} />);
    expect(screen.getByText("Not set up: no class days")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("is said in words, and unmarked only after asking", async () => {
    m.setup.mockResolvedValue({ ok: true });
    render(<SetupToggle cohortId="c" done days={4} />);
    expect(screen.getByText("Set up")).toBeTruthy();
    press("Mark as not set up");
    expect(m.setup).not.toHaveBeenCalled();
    aMomentLater();
    press("Mark not set up?");
    await waitFor(() => expect(m.setup).toHaveBeenCalledWith({ cohortId: "c", done: false }));
  });
});

describe("the class days' windows", () => {
  it("keeps a weekday button's size when it is chosen", () => {
    render(<AddDays cohortId="c" left={4} />);
    press("Add class days");
    const monday = button(/^Mon/);
    const before = monday.dataset.kind;
    fireEvent.click(monday);
    expect(monday.getAttribute("aria-pressed")).toBe("true");
    expect(monday.dataset.kind).toBe(before);
  });

  it("says in the window why the days were not added", async () => {
    m.days.mockResolvedValue({ ok: false, error: "That time has passed." });
    render(<AddDays cohortId="c" left={4} />);
    press("Add class days");
    // as Make the school does: a button that waits says what for
    expect(screen.getByText("Still needs a first day and a weekday.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("First day"), { target: { value: "2099-03-02" } });
    expect(screen.getByText("Still needs a weekday.")).toBeTruthy();
    press(/^Mon/);
    expect(screen.queryByText(/Still needs/)).toBeNull();
    for (const none of ["", "0"]) {
      fireEvent.change(screen.getByLabelText("How many classes"), { target: { value: none } });
      expect(screen.getByText("Still needs the number of classes.")).toBeTruthy();
    }
    fireEvent.change(screen.getByLabelText("How many classes"), { target: { value: "500" } });
    expect(screen.getByText("At most 18 classes at a time.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("How many classes"), { target: { value: "4" } });
    expect(screen.queryByText(/At most/)).toBeNull();
    press("Add them");
    expect((await screen.findByRole("alert")).textContent).toBe("That time has passed.");
  });

  it("says in the window why a day was not moved, even when nothing was reached", async () => {
    m.move.mockRejectedValue(new Error("offline"));
    render(
      <ClassDays>
        <ChangeDay sessionId="s" at="2099-03-02T23:00:00Z" />
      </ClassDays>
    );
    press("Change");
    fireEvent.submit(screen.getByLabelText("Day").closest("form")!);
    expect(m.move).not.toHaveBeenCalled();
    await sayYes("Move this class to Monday, March 2, 2099, 5:00 PM?", "Move it");
    expect((await screen.findByRole("alert")).textContent).toBe(
      "That did not go through. Try again."
    );
  });
});

it("keeps the keyboard with the days when the one he called off is gone", async () => {
  m.off.mockResolvedValue({ ok: true });
  const days = (left: boolean) => (
    <ClassDays>
      {left ? <ChangeDay sessionId="s" at="2099-03-02T23:00:00Z" /> : <p>Called off</p>}
    </ClassDays>
  );
  const { rerender } = render(days(true));
  button("Change").focus();
  press("Change");
  press("Call it off");
  aMomentLater();
  press("Call it off?");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  // the page is read again, and the button he came from is not there any more
  rerender(days(false));
  expect(document.activeElement).toBe(screen.getByRole("group", { name: "Class days" }));
});

describe("a contact", () => {
  it("keeps a long tag whole and says why it is refused", async () => {
    m.tag.mockResolvedValue({ ok: false, error: "Keep a tag to 30 letters." });
    render(<Tags contactKey="k" tags={[]} />);
    const field = screen.getByRole<HTMLInputElement>("textbox");
    expect(field.maxLength).toBe(-1);
    fireEvent.change(field, { target: { value: "x".repeat(120) } });
    fireEvent.submit(field.closest("form")!);
    expect(await screen.findByText("Keep a tag to 30 letters.")).toBeTruthy();
    expect(field.value).toHaveLength(120);
  });

  it("says a change of stage was saved", async () => {
    m.stage.mockResolvedValue({ ok: true });
    render(<StagePicker contactKey="k" stage="lead" derived="lead" />);
    press("Talking");
    expect(await screen.findByText("Moved to Talking.")).toBeTruthy();
  });
});

it("writes the day of a start in words", () => {
  render(
    <StartVoid
      startId="s"
      choices={[{ source: "placement", id: "e", score: 1140, at: "2026-12-28T18:00:00Z" }]}
    />
  );
  press("Void the start");
  expect(screen.getByRole("option", { name: /1140/ }).textContent).toMatch(/Dec 28/);
});

it("draws no note smaller than 12px", () => {
  const css = readFileSync("src/app/admin/_portal/admin.module.css", "utf8");
  expect(css.match(/\.figNote \{[^}]*\}/)![0]).toContain("font-size: 12px");
});
