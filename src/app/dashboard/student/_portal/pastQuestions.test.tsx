// @vitest-environment jsdom
// The Mistake Log is sent its list without the questions' words. Those on the screen are read ahead, so a press
// opens one at once; one that could not be read says so and can be read again; and one student's are never drawn
// for another.
import { Suspense } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PortalData, SittingsRead } from "@/lib/portal/data";
import type { RealSitting, Words } from "./mistakeLogData";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const read = vi.hoisted(() => vi.fn());
vi.mock("@/lib/portal/sittings-actions", () => ({
  actionPastQuestions: read,
  actionEarlierSittings: vi.fn(),
}));
vi.mock("./MistakeLogMore", () => ({ useMistakeMore: () => ({ play: vi.fn(), layer: null }) }));
// the calculator walk begins again when it is handed another question object
const drawn = vi.hoisted(() => ({ questions: [] as unknown[] }));
vi.mock("@/components/learn/quiz-shell/Explanation", () => ({
  Explanation: ({ q }: { q: unknown }) => (drawn.questions.push(q), null),
}));
vi.mock("./saveMark", () => ({ NOT_SAVED: "", saveMark: async () => true }));
vi.mock("./play/useGenerated", () => ({ useGenerated: () => ({}) }));
import MistakeLog from "./MistakeLog";
import { QuestionPicker } from "./ChatQuestions";
import { WORDS_AT_ONCE } from "./mistakeLogData";
import { PortalDataProvider } from "./portalData";
import { UNREAD_WORDS } from "./DidntLoad";

const light = (viewer: string, n: number): RealSitting => ({
  id: `r:${viewer}${n}`,
  day: 9,
  mode: "daily",
  name: "Daily 10",
  at: n,
  asked: [
    {
      id: `r:${viewer}${n}:0`,
      questionId: `${viewer}q${n}`,
      skill: "Circles and radians",
      right: false,
      seconds: 60,
      bookmarked: true,
      flagged: false,
    },
  ],
});
const words = (id: string): Words => ({
  picked: 0,
  sample: { prompt: `Words of ${id}`, choices: ["7", "8", "9", "11"], answer: 2, why: "" },
});
const all = async (ids: string[]) => Object.fromEntries(ids.map((id) => [id, words(id)]));

const open = (
  viewer: string,
  many: number,
  what: "log" | "picker" = "log",
  sit: (viewer: string, n: number) => RealSitting = light
) =>
  act(async () => {
    const own = { days: 9, today: "2026-12-28", exams: [], now: 0, testIn: null, label: "" };
    const later: SittingsRead = {
      sittings: Array.from({ length: many }, (_, n) => sit(viewer, n)),
      failed: false,
    };
    const data = {
      viewer,
      student: own,
      sittingsLater: Promise.resolve(later),
      planId: "pro",
      access: { questionsLeft: null },
      today: { dailyDone: true },
    } as unknown as PortalData;
    render(
      <div className="kp-shell">
        <PortalDataProvider data={data}>
          <Suspense>
            {what === "log" ? (
              <MistakeLog
                rail
                student={data.student}
                flags={false}
                onSkill={() => undefined}
                onTrail={() => undefined}
              />
            ) : (
              <QuestionPicker onPick={() => undefined} onLeave={() => undefined} />
            )}
          </Suspense>
        </PortalDataProvider>
      </div>
    );
  });
const press = (of: HTMLElement) => act(async () => void fireEvent.click(of));
const rows = () => screen.getAllByRole("button", { name: /^Circles and radians/ });

const online = () => act(async () => void window.dispatchEvent(new Event("online")));

beforeEach(() => {
  read.mockReset();
  drawn.questions.length = 0;
});
afterEach(cleanup);

it("reads the ones on the screen ahead, once, a few dozen at a time, and opens one at once", async () => {
  read.mockImplementation(all);
  await open("a", 60);
  // the first few come alone, so the rest never hold them up
  expect(read.mock.calls.map(([ids]) => ids.length)).toEqual([5, WORDS_AT_ONCE - 5]);
  await press(rows()[1]);
  expect(screen.getByText("Words of r:a1:0")).toBeTruthy();
  await press(screen.getByRole("button", { name: "Question after" }));
  expect(screen.getByText("Words of r:a2:0")).toBeTruthy();
  expect(read).toHaveBeenCalledTimes(2);
});

it("a question pressed before its turn is asked for right away, and only once", async () => {
  const come: (() => void)[] = [];
  read.mockImplementation(
    (ids: string[]) => new Promise((done) => come.push(async () => done(await all(ids))))
  );
  await open("g", 20);
  expect(read.mock.calls.map(([ids]) => ids.length)).toEqual([5]);
  await press(rows()[12]);
  expect(read.mock.calls[1][0]).toEqual(["r:g12:0"]);
  while (come.length) await act(async () => come.shift()!());
  expect(screen.getByText("Words of r:g12:0")).toBeTruthy();
  const asked = read.mock.calls.flatMap(([ids]) => ids);
  expect(asked).toHaveLength(new Set(asked).size);
});

it("opens one whose words are still on their way, and draws them when they come", async () => {
  let come: (got: Record<string, Words>) => void = () => undefined;
  read.mockReturnValue(new Promise((done) => (come = done)));
  await open("b", 1);
  await press(rows()[0]);
  expect(screen.getByRole("heading", { name: "Question 1" })).toBeTruthy();
  expect(screen.queryByText(/Words of/)).toBeNull();
  await act(async () => come(await all(["r:b0:0"])));
  expect(screen.getByText("Words of r:b0:0")).toBeTruthy();
  expect(read).toHaveBeenCalledTimes(1);
});

it("says one didn't load, and reads it again", async () => {
  read.mockResolvedValue(null);
  await open("c", 1);
  await press(rows()[0]);
  // opening it asked once more by itself
  expect(read).toHaveBeenCalledTimes(2);
  expect(screen.getByText(UNREAD_WORDS)).toBeTruthy();
  read.mockImplementation(all);
  await press(screen.getByRole("button", { name: "Try again" }));
  expect(screen.getByText("Words of r:c0:0")).toBeTruthy();
});

it("never keeps one student's for another's page", async () => {
  read.mockImplementation(all);
  await open("d", 1);
  cleanup();
  await open("e", 1);
  await open("d", 1);
  expect(read.mock.calls.map(([ids]) => ids)).toEqual([["r:d0:0"], ["r:e0:0"], ["r:d0:0"]]);
});

it("the question picker in Chat says it is loading until their words are here", async () => {
  let come: (got: Record<string, Words>) => void = () => undefined;
  read.mockReturnValue(new Promise((done) => (come = done)));
  await open("f", 1, "picker");
  expect(screen.getByText("Loading your questions")).toBeTruthy();
  await act(async () => come(await all(["r:f0:0"])));
  expect(screen.getByText("Words of r:f0:0")).toBeTruthy();
});

it("one that failed is asked for again when the screen opens again, and never in a loop", async () => {
  read.mockResolvedValue(null);
  await open("h", 3, "picker");
  expect(screen.getByText(UNREAD_WORDS)).toBeTruthy();
  expect(read).toHaveBeenCalledTimes(1);
  // drawn again: not asked again
  await press(screen.getByRole("button", { name: "Math" }));
  await press(screen.getByRole("button", { name: "All" }));
  expect(read).toHaveBeenCalledTimes(1);
  cleanup();
  read.mockImplementation(all);
  await open("h", 3, "picker");
  expect(read).toHaveBeenCalledTimes(2);
  expect(screen.queryByText(UNREAD_WORDS)).toBeNull();
  expect(screen.getByText("Words of r:h2:0")).toBeTruthy();
});

it("one that failed is asked for again when the browser is back online, and one that is here is not", async () => {
  read.mockImplementation(async (ids: string[]) => {
    const got: Record<string, Words> = await all(ids);
    delete got["r:i1:0"];
    return got;
  });
  await open("i", 3, "picker");
  // the two that came are shown, and that one is missing is said
  expect(screen.getByText("Words of r:i0:0")).toBeTruthy();
  expect(screen.getByText(UNREAD_WORDS)).toBeTruthy();
  await online();
  expect(read.mock.calls.map(([ids]) => ids).slice(1)).toEqual([["r:i1:0"]]);
  read.mockImplementation(all);
  await online();
  expect(screen.getByText("Words of r:i1:0")).toBeTruthy();
  expect(screen.queryByText(UNREAD_WORDS)).toBeNull();
  await online();
  expect(read).toHaveBeenCalledTimes(3);
});

it("Preview says one didn't load, and stays open while it is read again", async () => {
  read.mockResolvedValue(null);
  await open("j", 2);
  await press(screen.getAllByRole("button", { name: /^Preview, / })[1]);
  const panel = () => screen.getByRole("group", { name: /^Preview of / });
  const again = () => within(panel()).getByRole("button", { name: "Try again" });
  expect(within(panel()).getByText(UNREAD_WORDS)).toBeTruthy();
  let come: (got: Record<string, Words> | null) => void = () => undefined;
  read.mockImplementation(() => new Promise((done) => (come = done)));
  await press(again());
  expect(read).toHaveBeenLastCalledWith(["r:j1:0"]);
  expect(again().hasAttribute("disabled")).toBe(true);
  await act(async () => come(null));
  expect(again().hasAttribute("disabled")).toBe(false);
  // the row's own button reads it again too, for a student with only a keyboard
  await press(screen.getAllByRole("button", { name: /^Preview, / })[1]);
  await act(async () => come(await all(["r:j1:0"])));
  expect(within(panel()).getByText("Words of r:j1:0")).toBeTruthy();
});

it("an open explanation is not begun again by a bookmark, or by its neighbors' words arriving", async () => {
  const come: (() => void)[] = [];
  read.mockImplementation(
    (ids: string[]) => new Promise((done) => come.push(async () => done(await all(ids))))
  );
  await open("k", 12);
  await act(async () => come.shift()!());
  await press(rows()[1]);
  const before = drawn.questions.length;
  expect(before).toBeGreaterThan(0);
  while (come.length) await act(async () => come.shift()!());
  await press(screen.getByRole("button", { name: "Bookmark" }));
  await press(screen.getByRole("button", { name: "Bookmark" }));
  expect(drawn.questions.length).toBeGreaterThan(before);
  expect(new Set(drawn.questions).size).toBe(1);
});

it("the picker's sorts speak only for their own questions", async () => {
  // the first is flagged, and only the second could not be read
  read.mockImplementation(async (ids: string[]) => {
    const got: Record<string, Words> = await all(ids);
    delete got["r:l1:0"];
    return got;
  });
  await open("l", 2, "picker", (viewer, n) => {
    const s = light(viewer, n);
    return { ...s, asked: s.asked.map((q) => ({ ...q, flagged: n === 0 })) };
  });
  expect(screen.getByText(UNREAD_WORDS)).toBeTruthy();
  await press(screen.getByRole("button", { name: "Flagged" }));
  expect(screen.queryByText(UNREAD_WORDS)).toBeNull();
  await press(screen.getByRole("button", { name: "Reading and Writing" }));
  expect(screen.getByText("None here yet")).toBeTruthy();
});
