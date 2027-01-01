// @vitest-environment jsdom
// What a screen reader hears of a press that changes the page, and where the keyboard is on the page that comes.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { until } from "@/test/until";

const calls = vi.hoisted(() => ({ start: vi.fn(), push: vi.fn(), rename: vi.fn() }));
vi.mock("@/components/portal/PortalPlace", () => ({ default: () => null }));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: calls.push, refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("../practice-actions", () => ({ startPractice: calls.start }));
vi.mock("../actions", () => ({ renameClass: calls.rename, reopenClass: vi.fn() }));
vi.mock("../admin-actions", () => ({}));
import BoardFrame from "./BoardFrame";
import { ClosedClasses } from "./ClosedClasses";
import { ClassSheet, CopyButton } from "./ClassTools";
import Frame from "./Frame";
import { PracticeStart } from "./PracticeStart";
import { Told } from "./Told";

class Still {
  observe() {}
  disconnect() {}
}
beforeEach(() => void vi.stubGlobal("ResizeObserver", Still));
afterEach(cleanup);
const SKILLS = [
  { id: "a", name: "Linear functions" },
  { id: "b", name: "Linear equations" },
  { id: "c", name: "Ratios" },
];
const start = () =>
  render(
    <Told>
      <PracticeStart
        classId="c"
        className="Period 2"
        empty={false}
        first={SKILLS[0]}
        suggested={[]}
        domains={[{ id: "d", label: "Algebra", math: true, skills: SKILLS }]}
      />
    </Told>
  );

it("says that the practice started", async () => {
  calls.start.mockResolvedValue({ ok: true, id: "p", message: "Practice started." });
  start();
  fireEvent.click(screen.getByRole("button", { name: "Start practice" }));
  await waitFor(() => expect(calls.push).toHaveBeenCalledWith("/school/classes/c/practice/p"));
  expect(document.querySelector("[data-told]")?.textContent).toBe("Practice started.");
});

it("says how many skills a search found", () => {
  start();
  fireEvent.click(screen.getByRole("button", { name: "Pick another skill" }));
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "linear" } });
  expect(screen.getByText("2 skills found").getAttribute("role")).toBe("status");
});

it("says that the link was copied", async () => {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: async () => {} },
  });
  render(<CopyButton text="x" label="Copy link" />);
  const said = screen.getByRole("status");
  expect(said.textContent).toBe("");
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect(said.textContent).toBe("Copied"));
});

it("a class renamed leaves the keyboard on the button", async () => {
  calls.rename.mockResolvedValue({ ok: true, message: "Renamed to Period 3." });
  const page = (name: string) => (
    <Told>
      <ClassSheet
        classId="c"
        name={name}
        code="LKV3PQ"
        link="https://school.test"
        teacherUserId={null}
        teachers={null}
        students={0}
        meeting={null}
        over={false}
      />
    </Told>
  );
  const { rerender } = render(page("Period 2"));
  fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  // the sheet takes the keyboard a moment after it opens: only then is the button's own focus his
  const sheet = screen.getByRole("dialog");
  await until(() => sheet.contains(document.activeElement));
  const button = screen.getByRole("button", { name: "Rename" });
  fireEvent.click(button);
  expect(calls.rename).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Period 3" } });
  button.focus();
  fireEvent.click(button);
  await waitFor(() =>
    expect(document.querySelector("[data-told]")?.textContent).toBe("Renamed to Period 3.")
  );
  rerender(page("Period 3"));
  expect(document.activeElement).toBe(button);
  expect(button).not.toBeDisabled();
});

it("the keyboard goes along to the board and back, and a first page leaves it alone", () => {
  const go = (path: string) => window.history.replaceState(null, "", path);
  const portal = () =>
    render(
      <Frame admin={false} name="Joan Pike" school="Lakeside High">
        <h1>Ratios</h1>
      </Frame>
    );
  go("/school/classes/c/practice/p");
  const first = portal();
  expect(document.activeElement).toBe(document.body);
  first.unmount();
  go("/school/board/c/practice/p");
  const board = render(
    <BoardFrame bare>
      <button type="button">Exit</button>
      <button type="button" data-first>
        Show answer
      </button>
    </BoardFrame>
  );
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Show answer" }));
  board.unmount();
  go("/school/classes/c/practice/p");
  portal();
  expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Ratios" }));
});

it("opening a class again promises its code only while the school's license lasts", () => {
  const closed = { id: "c", name: "Period 2", closedAt: "2026-12-20T18:00:00Z" } as never;
  const asked = (over: boolean) => {
    const { unmount } = render(<ClosedClasses classes={[closed]} readOnly={false} over={over} />);
    fireEvent.click(screen.getByRole("button", { name: "Open again" }));
    const said = screen.getByRole("dialog").textContent;
    unmount();
    return said;
  };
  expect(asked(false)).toContain("The class code works again.");
  expect(asked(true)).not.toContain("The class code works again.");
  expect(asked(true)).toContain("new students cannot join with its code");
});
