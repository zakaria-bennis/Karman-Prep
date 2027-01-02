// @vitest-environment jsdom
// The email to the parents says what was taught only when Zoom's transcript wrote it. With none it leaves that out,
// whatever was planned or ticked, and says why, with the way to put it right.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./actions", () => ({ actionAssign: vi.fn(async () => ({ ok: true, value: 1 })) }));
vi.mock("./own-session-actions", () => ({}));
vi.mock("./code-status-actions", () => ({
  actionKeepCodeStatus: vi.fn(async () => ({ ok: true })),
  actionReopenCodeStatus: vi.fn(async () => ({ ok: true })),
  actionSendCodeStatus: vi.fn(),
  actionKeepCodeDraft: vi.fn(async () => ({ ok: true, value: null })),
}));
vi.mock("./askStatus", () => ({ askOwnStatus: vi.fn() }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ name: "Pat Lane", readOnly: false }),
}));

import { SKILLS72 } from "@/lib/skills/ids72";
import { nextSentence, skillTitle, timeRange } from "@/lib/tutor-portal/status";
import { actionAssign } from "./actions";
import { askOwnStatus } from "./askStatus";
import {
  actionKeepCodeDraft,
  actionKeepCodeStatus,
  actionReopenCodeStatus,
  actionSendCodeStatus,
} from "./code-status-actions";
import { CodeStatus } from "./CodeStatus";
import { zoneHere } from "./useFits";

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
    notes: [],
    exam: null,
    next: null,
    findings: null,
    student: { sittings: [], days: 0, skills: [] },
    code: { held, parentEmail: null, zoom: false, gap },
  }) as unknown as Props["v"];

const seen = vi.fn();
window.HTMLElement.prototype.scrollIntoView = seen;
afterEach(() => {
  cleanup();
  seen.mockClear();
});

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
/** What a page knows of a session outlives a test, so each has its own. */
let of = 0;
const one = (more = {}) => ({
  id: `own-${++of}`,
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
  const held = one();
  const { unmount } = render(<CodeStatus v={student(null, [held])} onKept={() => {}} />);
  const type = (value: string) =>
    fireEvent.change(screen.getByRole("textbox", { name: "Status" }), { target: { value } });
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(actionKeepCodeDraft).not.toHaveBeenCalled();
  type("Ken did well.");
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(actionKeepCodeDraft).toHaveBeenCalledWith({
    studentClerkId: "k1",
    sessionId: held.id,
    text: "Ken did well.",
    homework: [],
    ...{ next: null, at: null },
    mark: { by: expect.any(String), n: expect.any(Number) },
    seen: null,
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
  const held = one({ went });
  render(<CodeStatus v={student(null, [held])} session={held.id} onKept={() => {}} />);
  expect(words()).toBe("Ken did well.");
  expect(screen.getByRole("textbox", { name: "Status" })).toHaveAttribute("readonly");
  expect(screen.queryByRole("button", { name: /Send|email/ })).toBeNull();
  expect(screen.getByRole("button", { name: "Copy it" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "It wasn't sent" })).toBeNull();
});

it("once sent, shows what went and leaves no Send", async () => {
  vi.mocked(actionSendCodeStatus).mockResolvedValue({ ok: true, value: null });
  const v = student(null, [one({ draft: { text: "Ken did well.", homework: [] } })]);
  v.code!.sends = true;
  v.code!.parentEmail = "dana@example.invalid";
  const onKept = vi.fn();
  render(<CodeStatus v={v} onKept={onKept} />);
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  const word = await screen.findByText("Sent to dana@example.invalid.");
  // on a phone the words are screens long: what happened stands over them, and is brought into sight
  const sent = screen.getByRole("textbox", { name: "Status" });
  expect(word.compareDocumentPosition(sent) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(seen).toHaveBeenCalledOnce();
  // and the keyboard, whose button is gone, is there too
  expect(screen.getByRole("heading", { name: "What Ken's parents were told" })).toHaveFocus();
  expect(words()).toBe("Ken did well.");
  expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
  expect(onKept).toHaveBeenCalled();
});

const box = () => screen.getByRole("textbox", { name: "Status" });
const type = (value: string) => fireEvent.change(box(), { target: { value } });

it("opens with the tutor's words after they leave and come back, on a page read before them", async () => {
  const v = student(null, [one()]);
  const first = render(<CodeStatus v={v} onKept={() => {}} />);
  type("Ken did well.");
  first.unmount();
  const second = render(<CodeStatus v={v} onKept={() => {}} />);
  expect(words()).toBe("Ken did well.");
  second.unmount();
  // the save never went through: the words are still there, and are saved again
  vi.useFakeTimers();
  vi.mocked(actionKeepCodeDraft).mockResolvedValueOnce({ ok: false, error: "No." });
  const w = student(null, [one()]);
  const third = render(<CodeStatus v={w} onKept={() => {}} />);
  type("Ken did very well.");
  await act(() => vi.advanceTimersByTimeAsync(1000));
  third.unmount();
  vi.mocked(actionKeepCodeDraft).mockClear();
  render(<CodeStatus v={w} onKept={() => {}} />);
  expect(words()).toBe("Ken did very well.");
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(actionKeepCodeDraft).toHaveBeenCalledWith(
    expect.objectContaining({ text: "Ken did very well." })
  );
  vi.useRealTimers();
});

const homework = (skill: string, due = "") =>
  `Ken did well.\n\nFor homework, Ken was assigned a practice set on ${skillTitle(skill)} in the Karman portal${due}.`;

it("sets the homework the email names, whatever fits the week by then", async () => {
  vi.mocked(actionSendCodeStatus)
    .mockClear()
    .mockResolvedValue({ ok: true, value: { value: 1 } });
  // kept before the ticks were kept with the words
  const draft = { text: homework(B, ", due Friday, December 1"), homework: [A], by: "x", n: 1 };
  const v = student(null, [one({ draft })]);
  v.code!.sends = true;
  v.code!.parentEmail = "dana@example.invalid";
  render(<CodeStatus v={v} onKept={() => {}} />);
  expect(screen.getByRole("button", { name: B })).toHaveAttribute("aria-pressed", "true");
  const said = words();
  expect(said).toContain(skillTitle(B));
  fireEvent.click(screen.getByRole("button", { name: "Send and set homework" }));
  await act(() => new Promise((r) => setTimeout(r, 50)));
  // and it stays said
  expect(screen.getByText("Sent to dana@example.invalid. The homework is set.")).toBeVisible();
  const { skillIds, dueOn } = vi.mocked(actionSendCodeStatus).mock.calls[0][0].homework!;
  expect(skillIds).toEqual([SKILLS72.find((k) => k.name === B)!.id]);
  // the day it is due is the one the email says, and not one long gone
  const day = new Date(`${dueOn}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  expect(said).toContain(`due ${day}.`);
});

it("shows both when another page changed it since, and sends nothing until the tutor picks", async () => {
  vi.mocked(actionSendCodeStatus).mockClear();
  const newer = { text: "Newer words.", homework: null, by: "other", n: 4 };
  const v = student(null, [one({ draft: { text: "Old words.", homework: null, by: "x", n: 1 } })]);
  v.code!.sends = true;
  v.code!.parentEmail = "dana@example.invalid";
  const open = async () => {
    vi.mocked(actionKeepCodeDraft).mockResolvedValueOnce({ ok: true, value: { newer } });
    fireEvent.click(screen.getByRole("button", { name: /^Send/ }));
    await screen.findByText(/on another page/);
  };
  render(<CodeStatus v={v} onKept={() => {}} />);
  await open();
  expect(actionSendCodeStatus).not.toHaveBeenCalled();
  expect(words()).toBe("Old words.");
  fireEvent.click(screen.getByRole("button", { name: "Use those words" }));
  expect(words()).toBe("Newer words.");
  await open();
  vi.useFakeTimers();
  type("Mine.");
  fireEvent.click(screen.getByRole("button", { name: "Keep these" }));
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(actionKeepCodeDraft).toHaveBeenLastCalledWith(
    expect.objectContaining({ text: "Mine.", seen: { by: "other", n: 4 } })
  );
  vi.useRealTimers();
});

it("lets one that was copied and never sent be written on again", async () => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => undefined) } });
  const v = student(null, [one({ draft: { text: "Ken did well.", homework: [], by: "x", n: 1 } })]);
  render(<CodeStatus v={v} onKept={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "Copy it" }));
  expect(await screen.findByText("Copied.")).toBeInTheDocument();
  expect(box()).toHaveAttribute("readonly");
  fireEvent.click(screen.getByRole("button", { name: "It wasn't sent" }));
  await vi.waitFor(() => expect(box()).not.toHaveAttribute("readonly"));
  expect(actionReopenCodeStatus).toHaveBeenCalledOnce();
  expect(words()).toBe("Ken did well.");
});

const sending = (draft: object, more = {}) => {
  const v = student(null, [one({ draft, ...more })]);
  v.code!.sends = true;
  v.code!.parentEmail = "dana@example.invalid";
  return v;
};
const ids = (...names: string[]) => names.map((n) => SKILLS72.find((k) => k.name === n)!.id);

it("asks for the homework the words name each time it is sent, until it goes", async () => {
  for (const f of [actionAssign, actionSendCodeStatus]) vi.mocked(f).mockClear();
  vi.mocked(actionSendCodeStatus).mockResolvedValue({ ok: false, error: "It didn't send." });
  render(
    <CodeStatus
      v={sending({ text: homework(A), homework: [A], by: "x", n: 1 })}
      onKept={() => {}}
    />
  );
  const press = async () => {
    fireEvent.click(screen.getByRole("button", { name: "Send and set homework" }));
    await vi.waitFor(() => expect(box()).not.toHaveAttribute("readonly"));
  };
  await press();
  await press();
  type(homework(B, ", due December 1"));
  await press();
  const asked = vi.mocked(actionSendCodeStatus).mock.calls.map(([a]) => a.homework!);
  expect(asked.map((a) => a.skillIds)).toEqual([ids(A), ids(A), ids(B)]);
  expect(asked[2].dueOn).toMatch(/-12-01$/);
  // never by itself: the email may not go
  expect(actionAssign).not.toHaveBeenCalled();
});

it("keeps words that name four skills, and says three is the most before it sends", async () => {
  vi.useFakeTimers();
  for (const f of [actionKeepCodeDraft, actionAssign, actionSendCodeStatus])
    vi.mocked(f).mockClear();
  render(
    <CodeStatus v={sending({ text: "Hi.", homework: [], by: "x", n: 1 })} onKept={() => {}} />
  );
  const four = SKILLS72.slice(0, 4).map((k) => skillTitle(k.name));
  type(`For homework, Ken was assigned ${four.join(", ")}.`);
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(actionKeepCodeDraft).toHaveBeenCalledOnce();
  expect(screen.getByText("Your edits are kept")).toBeInTheDocument();
  vi.useRealTimers();
  fireEvent.click(screen.getByRole("button", { name: "Send and set homework" }));
  expect(
    screen.getByText("A status can set 3 skills at most, and this one names 4.")
  ).toBeInTheDocument();
  expect(actionAssign).not.toHaveBeenCalled();
  expect(actionSendCodeStatus).not.toHaveBeenCalled();
});

it("stops when another page emailed it: sets nothing, copies no note, shows both words", async () => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => undefined) } });
  for (const f of [actionAssign, actionKeepCodeStatus]) vi.mocked(f).mockClear();
  const onKept = vi.fn();
  render(
    <CodeStatus v={sending({ text: homework(A), homework: [A], by: "x", n: 1 })} onKept={onKept} />
  );
  const sent = { at: ago(), text: "The words they have.", how: "karman" as const };
  vi.mocked(actionKeepCodeDraft).mockResolvedValueOnce({ ok: true, value: { sent } });
  fireEvent.click(screen.getByRole("button", { name: "Copy it" }));
  expect(await screen.findByText("This status has already been sent.")).toBeInTheDocument();
  expect(words()).toBe("The words they have.");
  expect(screen.getByLabelText("Your words here, not sent")).toHaveValue(homework(A));
  expect(actionAssign).not.toHaveBeenCalled();
  expect(actionKeepCodeStatus).not.toHaveBeenCalled();
  expect(onKept).toHaveBeenCalled();
});

it("sends nothing when the words couldn't be kept", async () => {
  for (const f of [actionAssign, actionSendCodeStatus]) vi.mocked(f).mockClear();
  vi.mocked(actionKeepCodeDraft).mockResolvedValueOnce({ ok: false, error: "Not kept." });
  render(
    <CodeStatus
      v={sending({ text: homework(A), homework: [A], by: "x", n: 1 })}
      onKept={() => {}}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: /^Send/ }));
  expect(await screen.findByText("This status wasn't sent. Not kept.")).toBeInTheDocument();
  expect(actionAssign).not.toHaveBeenCalled();
  expect(actionSendCodeStatus).not.toHaveBeenCalled();
});

it.each([
  ["Send and set homework", "This status wasn't sent."],
  ["Open in my email", "Your email wasn't opened, and nothing was sent."],
  ["Copy it", "Only the words were copied. No homework was set."],
])("says what didn't happen when %s is pressed with the connection gone", async (press, tells) => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => {}) } });
  vi.mocked(actionSendCodeStatus).mockClear();
  vi.mocked(actionKeepCodeDraft).mockRejectedValueOnce(new Error("offline"));
  const v = student(null, [one({ written: `Ken worked on circles. ${homework(A)}` })]);
  Object.assign(v.code!, { sends: true, parentEmail: "pat@example.com" });
  render(<CodeStatus v={v} onKept={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: press }));
  expect(
    await screen.findByText(`${tells} Your changes weren't kept. Try again.`)
  ).toBeInTheDocument();
  expect(actionSendCodeStatus).not.toHaveBeenCalled();
  expect(words()).toContain("Ken worked on circles.");
});

it("copies inside the press, before anything is waited for", () => {
  const order: string[] = [];
  Object.assign(navigator, {
    clipboard: { writeText: vi.fn(async () => void order.push("copied")) },
  });
  vi.mocked(actionKeepCodeDraft).mockImplementationOnce(async () => {
    order.push("saved");
    return { ok: true, value: null };
  });
  render(
    <CodeStatus v={sending({ text: "Hi.", homework: [], by: "x", n: 1 })} onKept={() => {}} />
  );
  fireEvent.click(screen.getByRole("button", { name: "Copy it" }));
  expect(order).toEqual(["copied"]);
});

it("never shows an empty form for a session that isn't there", () => {
  render(<CodeStatus v={sending({})} session="gone" onKept={() => {}} />);
  expect(screen.getByText("This status didn't open")).toBeInTheDocument();
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});

it("puts a day that has passed right when a copied one is opened again", async () => {
  const went = { at: ago(), text: homework(B, ", due Friday, December 1"), how: "copy" };
  // a day long gone, whatever today is
  vi.useFakeTimers({ now: new Date("2027-01-20T18:00:00Z"), toFake: ["Date"] });
  render(<CodeStatus v={student(null, [one({ went })])} session={`own-${of}`} onKept={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "It wasn't sent" }));
  await vi.waitFor(() => expect(box()).not.toHaveAttribute("readonly"));
  expect(words()).not.toContain("December 1");
  expect(screen.getByText(/^The homework is now due .* Check your words\.$/)).toBeVisible();
  expect(words()).toContain(skillTitle(B));
  vi.useRealTimers();
});

it("takes back the note when one about no session was never sent", async () => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => undefined) } });
  vi.mocked(actionReopenCodeStatus).mockClear();
  render(<CodeStatus v={student(null)} onKept={() => {}} />);
  type("Ken did well.");
  fireEvent.click(screen.getByRole("button", { name: "Copy it" }));
  fireEvent.click(await screen.findByRole("button", { name: "It wasn't sent" }));
  await vi.waitFor(() => expect(box()).not.toHaveAttribute("readonly"));
  expect(actionReopenCodeStatus).toHaveBeenCalledWith(
    expect.objectContaining({ sessionId: undefined, text: "Ken did well." })
  );
  // they live only while this page is open
  expect(screen.queryByText("Your edits are kept")).toBeNull();
});

it("shows it as sent when the provider had it already", async () => {
  vi.mocked(actionSendCodeStatus).mockResolvedValueOnce({
    ok: false,
    error: "This status has already been sent.",
  });
  const sent = { at: ago(), text: null, how: "karman" as const };
  vi.mocked(actionKeepCodeDraft)
    .mockResolvedValueOnce({ ok: true, value: null })
    .mockResolvedValueOnce({ ok: true, value: { sent } });
  render(
    <CodeStatus v={sending({ text: "Mine.", homework: [], by: "x", n: 1 })} onKept={() => {}} />
  );
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText("The words that went out weren't kept.")).toBeInTheDocument();
  expect(screen.getByLabelText("Your words here, not sent")).toHaveValue("Mine.");
  expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
});

it("keeps naming the homework it set once the student's page is read again", async () => {
  vi.mocked(actionAssign).mockResolvedValue({ ok: true, value: 1 });
  // copied, and the note of it not kept: it is still one to send
  vi.mocked(actionKeepCodeStatus).mockResolvedValueOnce({ ok: false, error: "Not kept." });
  Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => {}) } });
  const names = SKILLS72.slice(0, 6).map((k) => k.name);
  const v = student(null);
  const missed = names.flatMap((skill) => Array(3).fill({ skill, right: false, seconds: 60 }));
  Object.assign(v, { clerkId: "k-own" });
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

const address = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Parents' email" });
const write = (value: string) => fireEvent.change(address(), { target: { value } });

it("keeps the parents' address typed here, for every status of that student, until it is the saved one", () => {
  const v = sending({ text: "Ken did well.", homework: [], by: "x", n: 1 });
  const { unmount } = render(<CodeStatus v={v} onKept={() => {}} />);
  write("new@example.invalid");
  unmount();
  const next = sending({ text: "Ken did better.", homework: [], by: "x", n: 1 });
  const again = render(<CodeStatus v={next} onKept={() => {}} />);
  expect(address()).toHaveValue("new@example.invalid");
  again.unmount();
  // saved since, here or elsewhere: what is saved is shown
  next.code!.parentEmail = "third@example.invalid";
  render(<CodeStatus v={next} onKept={() => {}} />);
  expect(address()).toHaveValue("third@example.invalid");
});

it("says why it can't be sent when the address is missing or not whole", () => {
  const v = { ...sending({ text: "Ken did well.", homework: [], by: "x", n: 1 }), clerkId: "k2" };
  render(<CodeStatus v={v} onKept={() => {}} />);
  expect(screen.queryByText(/parents' email/)).toBeNull();
  write("");
  expect(screen.getByText("Add the parents' email to send this.")).toBeInTheDocument();
  write("a@b");
  expect(screen.getByText("Check the parents' email to send this.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
});

it("says so when the words have reached the most a status holds", () => {
  render(<CodeStatus v={student(null, [one()])} onKept={() => {}} />);
  type("a".repeat(3799));
  expect(screen.queryByText(/characters/)).toBeNull();
  type("a".repeat(3800));
  expect(screen.getByText(/3,800 characters/)).toBeInTheDocument();
});

it("says what the student had already, and not that it is set", async () => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => undefined) } });
  vi.mocked(actionAssign).mockResolvedValueOnce({ ok: true, value: 0 });
  const v = student(null, [one({ draft: { text: homework(A), homework: [A], by: "x", n: 1 } })]);
  render(<CodeStatus v={v} session={v.code!.held[0].id} onKept={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "Copy it" }));
  expect(await screen.findByText(`Copied. Ken already has ${A}.`)).toBeInTheDocument();
});

it("says the homework stays when one that set some was never sent", async () => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => undefined) } });
  const v = student(null, [one({ draft: { text: homework(A), homework: [A], by: "x", n: 1 } })]);
  const { unmount } = render(<CodeStatus v={v} session={v.code!.held[0].id} onKept={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "Copy it" }));
  expect(await screen.findByText("Copied. The homework is set.")).toBeInTheDocument();
  unmount();
  render(<CodeStatus v={v} session={v.code!.held[0].id} onKept={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "It wasn't sent" }));
  expect(await screen.findByText(/The homework is still set/)).toBeInTheDocument();
});

const FRI = { id: "n-fri", start: "2027-01-22T18:00:00Z", end: "2027-01-22T19:00:00Z" };
const MON = { id: "n-mon", start: "2027-01-25T18:00:00Z", end: "2027-01-25T19:00:00Z" };
const OURS = (next: typeof FRI) => nextSentence(next, { zone: zoneHere() });
const about = (id: string, draft: object | null, next: typeof FRI | null) => {
  const held = { id, start: "2027-01-19T18:00:00Z", minutes: 60, written: null, draft, went: null };
  const v = student(null, [held]);
  Object.assign(v.code!, { sends: true, parentEmail: "p@example.com", next });
  return v;
};
describe("the next session", () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date("2027-01-20T18:00:00Z"), toFake: ["Date"] }));
  afterEach(() => vi.useRealTimers());

  it("is put right in the tutor's words where our own sentence stands, and said when it changed", () => {
    const text = `${homework(B, ", due Friday, January 22")} ${OURS(FRI)}\n\nMy own line.`;
    const draft = { text, homework: null, next: FRI, by: "x", n: 1 };
    render(<CodeStatus v={about("n1", draft, MON)} onKept={() => {}} />);
    expect(words()).toBe(
      text.replace("due Friday, January 22", "due Monday, January 25").replace(OURS(FRI), OURS(MON))
    );
    expect(
      screen.getByText(/The next session is now Monday, January 25, .* Check your words\./)
    ).toBeInTheDocument();
  });

  it("is left in any other words, also with none on the Schedule, each time it is opened", () => {
    for (const [n, next] of [MON, null].entries()) {
      const text = `${OURS(FRI).replace(/\.$/, "!")} Please call me at 6 PM.`;
      const draft = { text, homework: null, next: FRI, by: "x", n: 1 };
      for (let times = 0; times < 2; times++) {
        const page = render(<CodeStatus v={about(`n2${n}`, draft, next)} onKept={() => {}} />);
        expect(words()).toBe(text);
        page.unmount();
      }
    }
  });

  it("that changed stops Send once, and the next press takes the new one along", async () => {
    const error =
      "The next session is now Monday, January 25. Check your words, then press Send again.";
    const send = vi.mocked(actionSendCodeStatus);
    send.mockClear();
    send.mockResolvedValueOnce({ ok: false, error, right: { text: "Not used.", next: MON } });
    const onKept = vi.fn();
    render(<CodeStatus v={about("n3", null, FRI)} onKept={onKept} />);
    expect(words()).toContain(OURS(FRI));
    fireEvent.click(screen.getByRole("button", { name: /^Send/ }));
    expect(await screen.findByText(error)).toBeInTheDocument();
    expect(words()).toContain(OURS(MON));
    expect(onKept).toHaveBeenCalled();
    send.mockResolvedValueOnce({ ok: false, error: "It didn't send." });
    await vi.waitFor(() => expect(screen.getByRole("button", { name: /^Send/ })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: /^Send/ }));
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(send.mock.calls.map((c) => c[0].next)).toEqual([FRI, MON]);
  });
});

describe("a family in another time zone", () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date("2027-01-20T18:00:00Z"), toFake: ["Date"] }));
  afterEach(() => vi.useRealTimers());
  const AWAY = "Asia/Kolkata";
  const LINE = "Times are in the family's own time.";
  const ours = (next: typeof FRI) => nextSentence(next, { zone: AWAY });
  const far = (id: string, draft: object | null, zone: string | null = AWAY) => {
    const v = about(id, draft, MON);
    v.code!.zone = zone;
    return v;
  };
  const due = () => /due [A-Z][a-z]+day, [A-Z][a-z]+ \d+/.exec(words())?.[0];

  it("reads every time by its own clock, the tutor is told, and Send goes by the same one", async () => {
    const { unmount } = render(<CodeStatus v={far("z1", null, null)} onKept={() => {}} />);
    expect(words()).toContain(OURS(MON));
    expect(screen.queryByText(LINE)).toBeNull();
    const day = due();
    unmount();
    render(<CodeStatus v={far("z2", null)} onKept={() => {}} />);
    expect(words()).toContain(ours(MON));
    expect(words()).toContain("Session Duration\n\n11:30 PM–12:30 AM (1 hour)");
    expect(due()).toBe(day);
    expect(screen.getByText(LINE)).toBeInTheDocument();
    const send = vi.mocked(actionSendCodeStatus);
    send.mockClear();
    send.mockResolvedValueOnce({ ok: false, error: "It didn't send." });
    fireEvent.click(screen.getByRole("button", { name: /^Send/ }));
    await screen.findByText("It didn't send.");
    expect(send.mock.calls[0][0]).toMatchObject({ zone: AWAY, tutorZone: zoneHere() });
  });

  it("has our own sentences kept by the tutor's clock put right, and not a word of the tutor's", () => {
    const line = `Session Duration\n\n${timeRange(
      ...(["2027-01-19T18:00:00Z", "2027-01-19T19:00:00Z", zoneHere()] as const)
    )} (1 hour)`;
    const mine = "Please call me at 6 PM.";
    const kept = (text: string) => ({ text, homework: null, next: MON, by: "x", n: 1 });
    for (const [n, next] of [MON, undefined].entries()) {
      const draft = { ...kept(`${line}\n\n${mine} ${OURS(MON)}`), next };
      const page = render(<CodeStatus v={far(`z3${n}`, draft)} onKept={() => {}} />);
      const now = `Session Duration\n\n11:30 PM–12:30 AM (1 hour)\n\n${mine} ${ours(MON)}`;
      expect(words()).toBe(now);
      expect(screen.queryByText(/Check your words/)).toBeNull();
      page.unmount();
      // and it stays so when it is opened again
      const again = render(<CodeStatus v={far(`z4${n}`, kept(now))} onKept={() => {}} />);
      expect(words()).toBe(now);
      again.unmount();
    }
    const own = `Session Duration\n\nAbout an hour from 6\n\n${OURS(MON).replace(/\.$/, ", at my place.")}`;
    render(<CodeStatus v={far("z5", kept(own))} onKept={() => {}} />);
    expect(words()).toBe(own);
  });

  it("changes nothing when it is the tutor's own", () => {
    const text = `${OURS(MON)} My own line.`;
    const draft = { text, homework: null, next: MON, by: "x", n: 1 };
    render(<CodeStatus v={far("z6", draft, zoneHere())} onKept={() => {}} />);
    expect(words()).toBe(text);
    expect(screen.queryByText(LINE)).toBeNull();
  });
});

it("sets no homework when its sentence names none of ours, and says so", () => {
  const v = about("n4", { text: homework(B), homework: [B], next: null, by: "x", n: 1 }, null);
  render(<CodeStatus v={v} onKept={() => {}} />);
  type("For homework, Ken should finish chapter 3 of his book.");
  expect(screen.getByText(/names no skill we know/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
});

// homework the parents aren't told of, or words against it, is never set without a word
it.each(["Send and set homework", "Open in my email", "Copy it"])(
  "stops %s when the words don't name the ticked homework, until they do or none is ticked",
  async (press) => {
    for (const f of [actionAssign, actionSendCodeStatus]) vi.mocked(f).mockClear();
    vi.mocked(actionSendCodeStatus).mockResolvedValue({ ok: true, value: { value: 1 } });
    Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => {}) } });
    const text = "No homework this week. Enjoy the break!";
    render(<CodeStatus v={sending({ text, homework: [A], by: "x", n: 1 })} onKept={() => {}} />);
    const note = `Your words don't name this homework: ${A}. Untick it, or add the sentence.`;
    expect(screen.queryByText(note)).toBeNull();
    for (let n = 0; n < 2; n++) fireEvent.click(screen.getByRole("button", { name: press }));
    expect(screen.getByText(note)).toBeInTheDocument();
    for (const f of [actionAssign, actionSendCodeStatus]) expect(f).not.toHaveBeenCalled();
    expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Add the sentence" }));
    expect(screen.queryByText(note)).toBeNull();
    expect(words()).toMatch(
      /^For homework, Ken was assigned a practice set on .* Enjoy the break!$/
    );
    type(text);
    fireEvent.click(screen.getByRole("button", { name: A, pressed: true }));
    expect(screen.queryByText(note)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await screen.findAllByText(/Sent to/);
    expect(vi.mocked(actionSendCodeStatus).mock.calls[0][0]).toMatchObject({ text });
    expect(vi.mocked(actionSendCodeStatus).mock.calls[0][0].homework).toBeUndefined();
  }
);
