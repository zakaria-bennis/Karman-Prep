// @vitest-environment jsdom
// Today while a full-length exam's clock runs: it leads back to the exam, and says neither "Start anyway" nor a due day.
import { render, screen } from "@testing-library/react";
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
