// @vitest-environment jsdom
// The seat link's last step: a score report that could not be read, and its scores typed in by hand. The page's own
// form once held this one, and a browser sends the outer form: the page opened again without the seat.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/app/(site)/reserve/actions", () => ({ saveStart: vi.fn() }));
vi.mock("@/lib/score-reports/actions", () => ({ actionCorrectReport: vi.fn() }));

import { actionCorrectReport } from "@/lib/score-reports/actions";
import { saveStart } from "@/app/(site)/reserve/actions";
import RegistrationFlight from "./RegistrationFlight";

const SEAT = "42cd44e2-85a5-41f6-8dc9-221733396b36";
const unread = {
  id: "6f1c8f62-4a8e-4b8c-9a55-0b1f2e3d4c5b",
  kind: "before" as const,
  uploadedAt: "2027-01-01T12:00:00Z",
  total: null,
  readingWriting: null,
  math: null,
  testDate: null,
  corrected: false,
  locked: false,
};

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.stubGlobal("fetch", () => Promise.resolve(Response.json({ report: unread })));
  vi.mocked(actionCorrectReport).mockResolvedValue({
    ok: true,
    report: { ...unread, total: 1210, readingWriting: 600, math: 610, testDate: "2026-12-05" },
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("saves typed scores with the seat, and sends no other form", async () => {
  render(
    <RegistrationFlight
      token={SEAT}
      parentToken="p"
      name="Ava"
      filledBy="parent"
      claimed={false}
      registered
      known={{ score: "1200", goal: "1400" }}
    />
  );
  const pdf = new File(["%PDF-1.7"], "report.pdf", { type: "application/pdf" });
  fireEvent.change(document.querySelector("input[type='file']")!, { target: { files: [pdf] } });
  const save = await screen.findByRole("button", { name: "Save" });
  expect(document.querySelectorAll("form")).toHaveLength(1);
  const type = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  type("Reading and Writing", "600");
  type("Math", "610");
  type("Test date", "2026-12-05");
  fireEvent.click(save);
  await waitFor(() =>
    expect(actionCorrectReport).toHaveBeenCalledWith({
      id: unread.id,
      seat: SEAT,
      total: 1210,
      readingWriting: 600,
      math: 610,
      testDate: "2026-12-05",
    })
  );
  await screen.findByText(/1210/);
  expect(saveStart).not.toHaveBeenCalled();
});
