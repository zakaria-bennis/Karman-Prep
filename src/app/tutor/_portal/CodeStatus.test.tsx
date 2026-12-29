// @vitest-environment jsdom
// The email to the parents starts with only the skills the tutor marked covered. The plan fills itself, so
// a planned skill is offered but never ticked: a quick Send cannot say it was taught.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./actions", () => ({ actionAssign: vi.fn() }));
vi.mock("./code-status-actions", () => ({
  actionKeepCodeStatus: vi.fn(),
  actionSendCodeStatus: vi.fn(),
}));
vi.mock("./askStatus", () => ({ askOwnStatus: vi.fn() }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ name: "Pat Lane", readOnly: false }),
}));

import { SKILLS72 } from "@/lib/skills/ids72";
import { CodeStatus } from "./CodeStatus";

const [A, B] = SKILLS72.map((k) => k.name);
type Props = ComponentProps<typeof CodeStatus>;
const student = (covered: boolean) =>
  ({
    clerkId: "k1",
    first: "Ken",
    name: "Ken Walker",
    plan: [
      { skill: A, why: "", covered },
      { skill: B, why: "", covered: false },
    ],
    homework: [],
    exam: null,
    next: null,
    findings: null,
    student: { sittings: [], days: 0, skills: [] },
    code: { held: [], parentEmail: null, zoom: false },
  }) as unknown as Props["v"];

afterEach(cleanup);

const ticked = () =>
  within(screen.getByRole("group", { name: "What you taught" }))
    .getAllByRole("button", { pressed: true })
    .map((b) => b.textContent);

it("ticks nothing that was only planned", () => {
  render(<CodeStatus v={student(false)} onKept={() => {}} />);
  const group = screen.getByRole("group", { name: "What you taught" });
  expect(within(group).getByRole("button", { name: A })).toBeInTheDocument();
  expect(within(group).queryAllByRole("button", { pressed: true })).toEqual([]);
});

it("ticks what the tutor marked covered", () => {
  render(<CodeStatus v={student(true)} onKept={() => {}} />);
  expect(ticked()).toEqual([A]);
});
