// @vitest-environment jsdom
// After a deposit, the last page says what the student has until the seat opens: never the Free plan to a
// student with Pro.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/app/(site)/reserve/actions", () => ({ saveStart: vi.fn() }));
vi.mock("@/components/score-report/EntryStep", () => ({ default: () => null }));

import { saveStart } from "@/app/(site)/reserve/actions";
import RegistrationFlight from "./RegistrationFlight";
import type { StudentHas } from "@/lib/reserve/types";

const page = (has: StudentHas, filledBy: "parent" | "student") =>
  renderToStaticMarkup(
    <RegistrationFlight
      token="t"
      parentToken="p"
      name="Ava"
      filledBy={filledBy}
      claimed={filledBy === "student"}
      mine
      registered
      opens="on February 15, two weeks before the first class"
      has={has}
    />
  ).replaceAll("&#x27;", "'");

it("tells a student and a parent what the account has until the seat opens", () => {
  expect(page("free", "student")).toContain("Start on the Free plan today");
  expect(page("free", "parent")).toContain("Ava's account starts on the Free plan.");
  const pro = page("pro", "student");
  expect(pro).toContain("It has everything in Pro today, and your Cohort opens on February 15");
  expect(pro).toContain("Your account has everything in Pro today.");
  expect(page("pro", "parent")).toContain("Ava's account has everything in Pro today.");
  for (const html of [pro, page("pro", "parent"), page("unknown", "parent")])
    expect(html).not.toContain("Free plan");
});

describe("answers that are on the seat already", () => {
  const save = vi.mocked(saveStart);
  const SAID = /These are saved already/;
  /** Once it can be pressed: after a failed save the words come a moment before the button is back. */
  const press = async (name: string) =>
    fireEvent.click(await screen.findByRole("button", { name }));
  const last = () => screen.findByText("Ava's own link");

  beforeEach(async () => {
    save.mockReset();
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    render(
      <RegistrationFlight
        token="t"
        parentToken="p"
        name="Ava"
        filledBy="parent"
        claimed={false}
        known={{ score: "1200", goal: "1400" }}
      />
    );
    fireEvent.submit(document.querySelector("form")!);
    await screen.findByText("Change the scores");
    fireEvent.submit(document.querySelector("form")!);
    // the next question has the keyboard, and is read out
    const asks = await screen.findAllByRole("radio");
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));
    fireEvent.click(asks[0]);
    fireEvent.click(await screen.findByRole("button", { name: "Saturdays" }));
    await press("Continue");
    await screen.findByRole("button", { name: "Finish" });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("goes on by itself when the same answers were sent here and no reply came", async () => {
    save.mockRejectedValueOnce(new Error("lost"));
    save.mockResolvedValueOnce({ ok: false, error: "student" });
    await press("Finish");
    await screen.findByText(/That didn't save/);
    await waitFor(() => screen.getByRole("button", { name: "Finish" }));
    await press("Finish");
    await last();
  });

  it("says so when it was not from here, and the next press goes on", async () => {
    save.mockResolvedValue({ ok: false, error: "student" });
    await press("Finish");
    await screen.findByText(SAID);
    await press("Continue");
    await last();
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("says so when an answer was changed after the press that got no reply", async () => {
    save.mockRejectedValueOnce(new Error("lost"));
    save.mockResolvedValue({ ok: false, error: "student" });
    await press("Finish");
    await screen.findByText(/That didn't save/);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Soccer in spring" } });
    await press("Finish");
    await screen.findByText(SAID);
  });
});
