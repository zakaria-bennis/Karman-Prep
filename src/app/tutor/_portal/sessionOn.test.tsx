// @vitest-environment jsdom
// The student's page while their session is on: it is this one, not the next. The dev sample's own student.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { sampleStudent, sampleTutor } from "@/app/dev/tutor-tour/sample";

const NOW = Date.now();
const tutor = sampleTutor(NOW, false);
vi.mock("server-only", () => ({}));
vi.mock("./teach-actions", () => ({ actionSaveStudentDates: vi.fn() }));
vi.mock("./StartZoom", () => ({ StartZoom: () => null }));
vi.mock("./OwnSession", () => ({ JoinNext: () => null }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ ...tutor, readOnly: false }),
}));
import { StudentFacts } from "./StudentFacts";

afterEach(cleanup);
it.each([
  [-20, "This session", "Now"],
  [20, "Next session", null],
])("a session that begins in %i minutes is named %s", (minutes, name, says) => {
  const v = sampleStudent(NOW, false);
  const next = { ...v.next!, at: new Date(NOW + minutes * 60_000).toISOString() };
  render(
    <StudentFacts v={{ ...v, next }} sat={[]} onSat={vi.fn()} onGo={vi.fn()} onAdd={vi.fn()} />
  );
  expect(screen.getByText(name)).toBeInTheDocument();
  if (says) expect(screen.getByText(says)).toBeInTheDocument();
  else expect(screen.queryByText("Now")).toBeNull();
});
