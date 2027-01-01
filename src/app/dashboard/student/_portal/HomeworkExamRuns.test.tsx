// @vitest-environment jsdom
// Today while a full-length exam's clock runs: it leads back to the exam, and says neither "Start anyway" nor a due day.
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./portalData", () => ({ usePortalData: () => ({}) }));
vi.mock("./equipped", () => ({ useEquipped: () => ({ face: "fox", outfit: {} }) }));
vi.mock("./SceneBanner", () => ({
  SceneBanner: ({ words, children }: { words: React.ReactNode; children: React.ReactNode }) => (
    <section>
      {words}
      {children}
    </section>
  ),
}));
const data = vi.hoisted(() => ({ now: null as object | null }));
vi.mock("./portalData", async (real) => ({
  ...(await real<typeof import("./portalData")>()),
  usePortalData: () => data.now,
}));
import { ExamBanner } from "./HomeworkBits";

const draw = (running: boolean) =>
  render(
    <ExamBanner
      character={false}
      running={running}
      due={new Date(Date.now() + 3 * 86_400_000)}
      opens={0}
      closes={Infinity}
      number={1}
      name={["Placement exam", "Placement exam"]}
      open={false}
    />
  );

it("leads back to an exam that is running", () => {
  const { unmount } = draw(true);
  expect(screen.getByRole("button", { name: "Back to the exam" })).toBeInTheDocument();
  expect(screen.getByText("Started. Its clock is running.")).toBeVisible();
  expect(screen.queryByText(/^Due/)).toBeNull();
  unmount();
  draw(false);
  expect(screen.getByRole("button", { name: "Start anyway" })).toBeVisible();
});

it("goes straight back in, not to the list of exams", () => {
  const assign = vi.fn();
  vi.stubGlobal("location", { ...window.location, assign });
  data.now = {};
  draw(true);
  fireEvent.click(screen.getByRole("button", { name: "Back to the exam" }));
  expect(assign).toHaveBeenCalledWith("/learn/exam/1");
  vi.unstubAllGlobals();
  data.now = null;
});
