// @vitest-environment jsdom
// Where Reserve opens for a signed-in student whose answers are all known but the SAT: the saved SAT
// picks the cohort only when it is that very SAT (year and day), never by month name alone; a passed
// saved date picks nothing, so the date question is asked.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const m = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/app/(site)/reserve/actions", () => ({
  payForSeat: vi.fn(),
  saveEmail: vi.fn(),
  saveNames: vi.fn(),
}));
vi.mock("@/lib/analytics/client", () => ({ track: m.track }));
vi.mock("./RolePictures", () => ({ ParentPicture: () => null, StudentPicture: () => null }));

import ReserveForm from "./ReserveForm";
import { payForSeat } from "@/app/(site)/reserve/actions";
import { RESERVE } from "@/lib/marketing/reserve-copy";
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

describe("the cohort above the ways to pay", () => {
  it("is named by its SAT and its start week, as on Pricing", () => {
    // the March SAT's cohort starts in January, so "the March cohort" read as a March start
    const { container } = render(
      <ReserveForm
        programs={openPrograms(NOW)}
        me={{ who: "student", firstName: "Maya", fullName: "Maya Doe", satDate: "2027-03-06" }}
        open={open}
      />
    );
    expect(container.querySelector(".rs-chosen")?.textContent).toContain(
      "The March 6 SAT. Classes start the week of January 4."
    );
  });
});

describe("a save that never reaches the server", () => {
  it("shows the form's own line and keeps the form, where it used to put up the error screen", async () => {
    // a dropped connection: the server action's request rejects instead of answering
    vi.mocked(payForSeat).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(
      <ReserveForm
        programs={openPrograms(NOW)}
        me={{ who: "student", firstName: "Maya", fullName: "Maya Doe", satDate: "2027-03-06" }}
        open={open}
      />
    );
    const choice = document.querySelector<HTMLInputElement>('input[name="pay"]');
    expect(choice).not.toBeNull();
    fireEvent.click(choice!);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe(RESERVE.errors.server));
    expect(payForSeat).toHaveBeenCalledTimes(1);
    // still on the form: the payment choices are there to try again
    expect(document.querySelector('input[name="pay"]')).not.toBeNull();
  });
});

describe("the choices from a keyboard", () => {
  const program = () => [...document.querySelectorAll<HTMLInputElement>('input[name="program"]')];
  const pay = () => [...document.querySelectorAll<HTMLInputElement>('input[name="pay"]')];
  /** An arrow key on a set of radio buttons: the browser picks the next one while the key is down. */
  const arrowTo = (from: HTMLInputElement, to: HTMLInputElement) => {
    fireEvent.keyDown(from, { key: "ArrowDown" });
    fireEvent.click(to);
    fireEvent.keyUp(to, { key: "ArrowDown" });
  };
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  it("walks the SATs with the arrows, and goes on only when one is confirmed", async () => {
    firstStep("");
    arrowTo(program()[0], program()[1]);
    arrowTo(program()[1], program()[2]);
    await wait(350);
    expect(program()[2].checked).toBe(true); // still the same question
    fireEvent.submit(program()[2].form!); // Enter
    expect(screen.getByRole("heading").textContent).toBe(RESERVE.pay.headline);
    expect(screen.getByText(/The June 5 SAT\. Classes start the week of April 5\./)).toBeTruthy();
  });

  it("never opens the payment page from an arrow key", async () => {
    vi.mocked(payForSeat).mockClear();
    vi.mocked(payForSeat).mockResolvedValue({ ok: false, error: "server" });
    firstStep("2027-03-06");
    arrowTo(pay()[0], pay()[1]);
    await wait(300);
    expect(payForSeat).not.toHaveBeenCalled();
    fireEvent.click(pay()[1]); // Space on the one already picked
    await waitFor(() => expect(payForSeat).toHaveBeenCalledTimes(1));
    expect(vi.mocked(payForSeat).mock.calls[0][0]).toMatchObject({ payment: "installments" });
  });
});
