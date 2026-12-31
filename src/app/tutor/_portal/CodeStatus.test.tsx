// @vitest-environment jsdom
// The email to the parents says what was taught only when Zoom's transcript wrote it. With none it leaves that out,
// whatever was planned or ticked, and says why, with the way to put it right.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
import { skillTitle } from "@/lib/tutor-portal/status";
import { actionAssign } from "./actions";
import { askOwnStatus } from "./askStatus";
import { actionKeepCodeStatus } from "./code-status-actions";
import { CodeStatus } from "./CodeStatus";

const [A, B] = SKILLS72.map((k) => k.name);
type Props = ComponentProps<typeof CodeStatus>;
const student = (gap: string | null, held: object[] = []) =>
  ({
    clerkId: "k1",
    first: "Ken",
    name: "Ken Walker",
    plan: [
      { skill: A, why: "", covered: true },
      { skill: B, why: "", covered: false },
    ],
    homework: [],
    exam: null,
    next: null,
    findings: null,
    student: { sittings: [], days: 0, skills: [] },
    code: { held, parentEmail: null, zoom: false, gap },
  }) as unknown as Props["v"];

afterEach(cleanup);

const words = () => (screen.getByRole("textbox", { name: "Status" }) as HTMLTextAreaElement).value;

it("claims nothing was taught without a transcript, and says Zoom isn't connected", () => {
  render(<CodeStatus v={student("connect")} onKept={() => {}} />);
  expect(screen.getByText("Zoom isn't connected.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Connect Zoom" })).toHaveAttribute(
    "href",
    "/tutor?page=account"
  );
  expect(words()).not.toMatch(/covered|worked on/);
  expect(words().toLowerCase()).not.toContain(A.toLowerCase());
  expect(screen.queryByRole("group", { name: "What you taught" })).not.toBeInTheDocument();
});

it("says so when the transcript came and no status was written from it", async () => {
  const start = new Date(Date.now() - 2 * 3_600_000).toISOString();
  const held = [{ id: "s1", start, minutes: 60, written: null, sent: false }];
  const v = student(null, held);
  v.code!.zoom = true;
  vi.mocked(askOwnStatus).mockResolvedValue({ ok: true, value: { text: null, heard: true } });
  render(<CodeStatus v={v} onKept={() => {}} />);
  expect(await screen.findByText(/the AI couldn't write from it/)).toBeInTheDocument();
});

it("ticks the homework the written status names", () => {
  const written = `We covered it.\n\nFor homework, Ken was assigned a practice set on ${skillTitle(B)} in the Karman portal.`;
  const start = new Date(Date.now() - 2 * 3_600_000).toISOString();
  const held = [{ id: "s1", start, minutes: 60, written, sent: false }];
  render(<CodeStatus v={student(null, held)} onKept={() => {}} />);
  expect(words()).toContain(skillTitle(B));
  expect(screen.queryByText(/transcript/)).not.toBeInTheDocument();
});

it("keeps naming the homework it set once the student's page is read again", async () => {
  vi.mocked(actionAssign).mockResolvedValue({ ok: true } as never);
  vi.mocked(actionKeepCodeStatus).mockResolvedValue({ ok: true } as never);
  Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => {}) } });
  const names = SKILLS72.slice(0, 6).map((k) => k.name);
  const v = student(null);
  const missed = names.flatMap((skill) => Array(3).fill({ skill, right: false, seconds: 60 }));
  v.student = { ...v.student, days: 10, sittings: [{ day: 10, asked: missed }] } as never;
  const onKept = vi.fn();
  const { rerender } = render(<CodeStatus v={v} onKept={onKept} />);
  const before = words();
  expect(before).toContain(skillTitle(names[0]));
  fireEvent.click(screen.getByRole("button", { name: "Copy it" }));
  await vi.waitFor(() => expect(onKept).toHaveBeenCalled());
  const homework = names.slice(0, 3).map((title) => ({ title, state: "open", mine: true }));
  rerender(<CodeStatus v={{ ...v, homework } as never} onKept={onKept} />);
  const pressed = screen.getAllByRole("button", { pressed: true }).map((b) => b.textContent);
  expect(pressed).toEqual(names.slice(0, 3));
  for (const name of names.slice(3)) expect(words()).not.toContain(skillTitle(name));
});
