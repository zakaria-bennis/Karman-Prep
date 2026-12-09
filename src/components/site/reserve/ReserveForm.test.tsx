// @vitest-environment jsdom
// Where Reserve opens for a signed-in student whose answers are all known but the SAT: the saved SAT
// picks the cohort only when it is that very SAT (year and day), never by month name alone; a passed
// saved date picks nothing, so the date question is asked.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

const m = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/app/(site)/reserve/actions", () => ({
  payForSeat: vi.fn(),
  saveEmail: vi.fn(),
  saveNames: vi.fn(),
}));
vi.mock("@/lib/analytics/client", () => ({ track: m.track }));
vi.mock("./RolePictures", () => ({ ParentPicture: () => null, StudentPicture: () => null }));

import ReserveForm from "./ReserveForm";
import { openPrograms } from "@/lib/reserve/programs";

const NOW = new Date("2026-12-10T18:00:00Z"); // the March 2027 cohort is open
const open = {
  id: "11111111-1111-4111-8111-111111111111",
  who: "student" as const,
  email: "dad@example.com",
  name: "Sam Doe",
  student: "Maya",
  phone: "5551234567",
  program: "",
};
/** The step the form opened on (its first form_step view). */
const firstStep = (satDate: string) => {
  render(
    <ReserveForm
      programs={openPrograms(NOW)}
      me={{ who: "student", firstName: "Maya", fullName: "Maya Doe", satDate }}
      open={open}
    />
  );
  return m.track.mock.calls.find(([, e]) => e.kind === "view")?.[1].step;
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  window.localStorage.clear();
  m.track.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the SAT already saved on the account", () => {
  it("the March 2027 SAT itself places the student in the March 2027 cohort: no date question", () => {
    expect(openPrograms(NOW).map((p) => p.satDate)).toContain("2027-03-06");
    expect(firstStep("2027-03-06")).toBe("pay");
  });

  it("a passed March 2026 SAT places no one: the date question is asked", () => {
    expect(firstStep("2026-03-14")).toBe("date");
  });

  it("a different day in the same month places no one either", () => {
    expect(firstStep("2027-03-13")).toBe("date");
  });
});
