// @vitest-environment jsdom
// The rows under a lesson (founder, 2026-12-28): the strategy, then its quiz, and no tip of its own beside them. What the
// tip added is inside the strategy: every Math skill's calculator steps, and the few reading tips that say something new.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SkillLesson } from "./SkillLesson";

vi.mock("server-only", () => ({}));
vi.mock("./lesson/useLessonPlayer", () => ({
  useLessonPlayer: () => ({ layer: null, open: () => {}, failed: false }),
}));
afterEach(cleanup);

async function rows(id: string) {
  const { container } = render(<SkillLesson id={id} name={id} lead={false} underFilm />);
  const strategy = await screen.findByRole("button", { name: "Strategy" }, { timeout: 20000 });
  const quiz = screen.getByRole("link", { name: "Strategy quiz" });
  expect(strategy.compareDocumentPosition(quiz) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.queryByRole("button", { name: /tip$/i })).toBeNull();
  fireEvent.click(strategy);
  return [...container.querySelectorAll("h3")].map((h) => h.textContent);
}

it("puts the calculator steps at the end of a Math strategy", async () => {
  expect((await rows("m-circles")).slice(1)).toEqual(["On the calculator"]);
  expect(screen.getByText("Stay in radian mode")).toBeTruthy();
  expect(screen.getByRole("list", { name: "What to type" })).toBeTruthy();
}, 30000);

it("keeps a reading tip that adds something, inside the strategy", async () => {
  expect((await rows("rw-advanced-vocabulary")).slice(1)).toEqual(["Use word parts"]);
}, 30000);

it("shows only the strategy where the tip said it twice", async () => {
  expect(await rows("rw-key-details")).toHaveLength(1);
}, 30000);
