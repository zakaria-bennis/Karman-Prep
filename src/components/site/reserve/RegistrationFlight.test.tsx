// @vitest-environment jsdom
// After a deposit, the last page says what the student has until the seat opens: never the Free plan to a
// student with Pro.
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/app/(site)/reserve/actions", () => ({ saveStart: vi.fn() }));
vi.mock("@/components/score-report/EntryStep", () => ({ default: () => null }));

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
