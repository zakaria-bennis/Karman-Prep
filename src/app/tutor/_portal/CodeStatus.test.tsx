// @vitest-environment jsdom
// The email to the parents says what was taught only when Zoom's transcript wrote it. With none it leaves that out,
// whatever was planned or ticked, and says why, with the way to put it right.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./actions", () => ({ actionAssign: vi.fn() }));
vi.mock("./code-status-actions", () => ({
  actionKeepCodeStatus: vi.fn(),
  actionSendCodeStatus: vi.fn(),
  actionKeepCodeDraft: vi.fn(async () => ({ ok: true })),
}));
vi.mock("./askStatus", () => ({ askOwnStatus: vi.fn() }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ name: "Pat Lane", readOnly: false }),
}));

import { SKILLS72 } from "@/lib/skills/ids72";
import { skillTitle } from "@/lib/tutor-portal/status";
import { askOwnStatus } from "./askStatus";
import { actionKeepCodeDraft, actionSendCodeStatus } from "./code-status-actions";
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
  const held = [{ id: "s1", start, minutes: 60, written: null, draft: null, went: null }];
  const v = student(null, held);
  v.code!.zoom = true;
  vi.mocked(askOwnStatus).mockResolvedValue({ ok: true, value: { text: null, heard: true } });
  render(<CodeStatus v={v} onKept={() => {}} />);
  expect(await screen.findByText(/the AI couldn't write from it/)).toBeInTheDocument();
});

it("ticks the homework the written status names", () => {
  const written = `We covered it.\n\nFor homework, Ken was assigned a practice set on ${skillTitle(B)} in the Karman portal.`;
  const start = new Date(Date.now() - 2 * 3_600_000).toISOString();
  const held = [{ id: "s1", start, minutes: 60, written, draft: null, went: null }];
  render(<CodeStatus v={student(null, held)} onKept={() => {}} />);
  expect(words()).toContain(skillTitle(B));
  expect(screen.queryByText(/transcript/)).not.toBeInTheDocument();
});

const ago = () => new Date(Date.now() - 2 * 3_600_000).toISOString();
const one = (more = {}) => ({
  id: "s1",
  start: ago(),
  minutes: 60,
  written: "Ken worked on circles.",
  draft: null,
  went: null,
  ...more,
});

it("keeps what the tutor changes as they type, and as they leave, and opens with it", async () => {
  vi.useFakeTimers();
  vi.mocked(actionKeepCodeDraft).mockClear();
  const { unmount } = render(<CodeStatus v={student(null, [one()])} onKept={() => {}} />);
  const type = (value: string) =>
    fireEvent.change(screen.getByRole("textbox", { name: "Status" }), { target: { value } });
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(actionKeepCodeDraft).not.toHaveBeenCalled();
  type("Ken did well.");
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(actionKeepCodeDraft).toHaveBeenCalledWith({
    studentClerkId: "k1",
    sessionId: "s1",
    text: "Ken did well.",
    homework: null,
  });
  expect(screen.getByText("Your edits are kept")).toBeInTheDocument();
  type("Ken did very well.");
  unmount();
  expect(actionKeepCodeDraft).toHaveBeenLastCalledWith(
    expect.objectContaining({ text: "Ken did very well." })
  );
  vi.useRealTimers();
  const draft = { text: "Ken did very well.", homework: [B] };
  render(<CodeStatus v={student(null, [one({ draft })])} onKept={() => {}} />);
  expect(words()).toBe("Ken did very well.");
  expect(screen.getByRole("button", { name: B })).toHaveAttribute("aria-pressed", "true");
});

it("opens a sent one as the words that went out, with nothing to send", () => {
  const went = { at: ago(), text: "Ken did well.", how: "karman" };
  render(<CodeStatus v={student(null, [one({ went })])} session="s1" onKept={() => {}} />);
  expect(words()).toBe("Ken did well.");
  expect(screen.getByRole("textbox", { name: "Status" })).toHaveAttribute("readonly");
  expect(screen.queryByRole("button", { name: /Send|email/ })).toBeNull();
  expect(screen.getByRole("button", { name: "Copy it" })).toBeInTheDocument();
});

it("once sent, shows what went and leaves no Send", async () => {
  vi.mocked(actionSendCodeStatus).mockResolvedValue({ ok: true, value: undefined });
  const v = student(null, [one({ draft: { text: "Ken did well.", homework: [] } })]);
  v.code!.sends = true;
  v.code!.parentEmail = "dana@example.invalid";
  const onKept = vi.fn();
  render(<CodeStatus v={v} onKept={onKept} />);
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText("Sent to dana@example.invalid.")).toBeInTheDocument();
  expect(words()).toBe("Ken did well.");
  expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
  expect(onKept).toHaveBeenCalled();
});
