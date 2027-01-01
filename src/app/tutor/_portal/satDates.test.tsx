// @vitest-environment jsdom
// The SAT dates on a student's page: several can be ticked, and the sheet says so and which one the page shows.
// The dev sample's own student.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { sampleStudent, sampleTutor } from "@/app/dev/tutor-tour/sample";

const NOW = Date.now();
vi.mock("server-only", () => ({}));
vi.mock("./teach-actions", () => ({ actionSaveStudentDates: vi.fn() }));
vi.mock("./OwnSession", () => ({ JoinNext: () => null }));
vi.mock("./StartZoom", () => ({ StartZoom: () => null }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ ...sampleTutor(NOW, false), readOnly: false }),
}));

import { StudentFacts } from "./StudentFacts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("says that every date can be ticked and that the page shows the first", () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  const v = sampleStudent(NOW, false);
  const sat = v.sat.offered.slice(0, 1);
  render(<StudentFacts v={v} sat={sat} onSat={() => {}} onGo={() => {}} onAdd={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: /^(Change|Set a date)$/ }));
  expect(
    screen.getByText(new RegExp(`Tick every date ${v.first} plans to take. The first one is shown`))
  ).toBeInTheDocument();
});
