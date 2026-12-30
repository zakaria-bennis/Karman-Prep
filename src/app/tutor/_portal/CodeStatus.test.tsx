// @vitest-environment jsdom
// The email to the parents says what was taught only when Zoom's transcript wrote it. With none it leaves that out,
// whatever was planned or ticked, and says why, with the way to put it right.
import { cleanup, render, screen } from "@testing-library/react";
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
import { askOwnStatus } from "./askStatus";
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
