// @vitest-environment jsdom
// Sending a status: the homework ticked goes with it in one ask, so both are done or neither
// (statusHomework.test.ts). Invented names only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const calls = vi.hoisted(() => ({
  send: vi.fn(),
  again: vi.fn(),
  draft: vi.fn(),
  fetch: vi.fn(),
  keep: vi.fn(),
}));
vi.mock("./askStatus", () => ({ askDraft: calls.draft, askTranscript: calls.fetch }));
vi.mock("./status-actions", () => ({
  actionKeepStatus: calls.keep,
  actionSendStatus: calls.send,
  actionSendMissed: calls.again,
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ readOnly: false }),
}));

import { SKILLS72 } from "@/lib/skills/ids72";
import { dueIn } from "@/lib/tutor-portal/status";
import StatusPage from "./StatusPage";

const DRAFT = {
  bookingId: "b1",
  first: "Ana",
  studentClerkId: "s1",
  subject: "Ana Status (12/21)",
  text: "Next Steps\n\nFor homework, Ana was assigned a practice set on Linear functions in the Karman portal.",
  to: [],
  can: { chat: true, email: false, linked: null },
  linkReady: { google: false, microsoft: false },
  picks: [{ skill: "Linear functions", why: "Just taught" }],
  others: [],
  overdue: 0,
  open: 0,
  start: new Date(2026, 11, 24, 19).toISOString(),
  familyZone: null as string | null,
  ended: new Date(Date.now() - 3_600_000).toISOString(),
  due: "2027-01-05",
  notes: null,
  zoom: false,
  fireflies: false,
  fromTranscript: false,
  polished: false,
  alreadySent: false,
  edited: false,
  next: null as object | null,
  changed: null as string | null,
};
const open = async () => {
  const onSent = vi.fn();
  render(<StatusPage bookingId="b1" reviewed={0} onDone={vi.fn()} onSent={onSent} />);
  return { onSent, button: await screen.findByRole("button", { name: "Send and set homework" }) };
};

beforeEach(() => {
  vi.clearAllMocks();
  // the days written here are more than a week away, whenever this runs
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 28, 12) });
  calls.draft.mockResolvedValue({ ok: true, value: DRAFT });
  calls.keep.mockResolvedValue({ ok: true });
  calls.send.mockResolvedValue({
    ok: true,
    value: { sent: ["portal"], missed: [], homework: { value: 1 } },
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("which session it is about", () => {
  it("heads the status with the session's day", async () => {
    await open();
    expect(screen.getByRole("heading", { name: "Ana's status, Thu, Dec 24" })).toBeInTheDocument();
  });

  it("says the times are the family's own only when theirs differ from the tutor's", async () => {
    const line = "Times are in the family's own time.";
    await open();
    expect(screen.queryByText(line)).toBeNull();
    cleanup();
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    calls.draft.mockResolvedValue({ ok: true, value: { ...DRAFT, familyZone: here } });
    await open();
    expect(screen.queryByText(line)).toBeNull();
    cleanup();
    calls.draft.mockResolvedValue({ ok: true, value: { ...DRAFT, familyZone: "Asia/Kolkata" } });
    await open();
    expect(screen.getByText(line)).toBeInTheDocument();
  });

  it("says one that went out was sent, not that its edits are kept", async () => {
    calls.draft.mockResolvedValue({
      ok: true,
      value: { ...DRAFT, edited: true, alreadySent: true, missed: [] },
    });
    render(<StatusPage bookingId="b1" reviewed={0} onDone={vi.fn()} />);
    expect(await screen.findByText("Sent")).toBeInTheDocument();
    expect(screen.queryByText("Your edits are kept")).toBeNull();
  });
});

it("asks for how long it lasted when the session was ended right after it began", async () => {
  const text = `Session Duration\n\nFrom 2:54 AM\n\n${DRAFT.text}`;
  calls.draft.mockResolvedValue({ ok: true, value: { ...DRAFT, text } });
  await open();
  expect(screen.getByText(/ended right after it began/)).toBeInTheDocument();
  const now = text.replace("From 2:54 AM", "2:54 to 3:54 AM (1 hour)");
  fireEvent.change(screen.getByLabelText("Status"), { target: { value: now } });
  expect(screen.queryByText(/ended right after it began/)).toBeNull();
});

describe("sending a status", () => {
  it("says it can't tell when the answer never came back", async () => {
    calls.send.mockRejectedValue(new Error("offline"));
    const { button, onSent } = await open();
    fireEvent.click(button);
    expect(await screen.findByText(/We couldn't tell if it was sent/)).toBeInTheDocument();
    expect(onSent).not.toHaveBeenCalled();
  });

  it("goes on with the next session there is, and the next press sends", async () => {
    const error =
      "The next session is now Saturday, January 9. Check your words, then press Send again.";
    const next = { id: "b9", start: "2027-01-09T18:00:00Z", end: "2027-01-09T19:00:00Z" };
    const right = { text: `Put right. ${DRAFT.text}`, due: "2027-01-09", next };
    calls.send.mockResolvedValueOnce({ ok: false, error, right });
    const { button, onSent } = await open();
    fireEvent.click(button);
    expect(await screen.findByText(error)).toBeInTheDocument();
    expect(onSent).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Status")).toHaveValue(right.text);
    expect(screen.getByText("Homework, due Jan 9")).toBeInTheDocument();
    fireEvent.click(button);
    await waitFor(() => expect(onSent).toHaveBeenCalled());
    expect(calls.send.mock.calls.map((c) => c[0].next)).toEqual([null, next]);
    expect(calls.send.mock.calls[1][0]).toMatchObject({
      text: right.text,
      homework: { dueOn: right.due },
    });
  });

  it("sets the homework and the day the tutor wrote in its sentence, and shows them", async () => {
    const { button } = await open();
    const write = (work: string) =>
      fireEvent.change(screen.getByLabelText("Status"), {
        target: { value: `For homework, Ana has ${work}` },
      });
    write("a practice set on percentages, due Friday, January 8.");
    expect(screen.getByText("Homework, due Jan 8")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Percentages/, pressed: true })).toBeInTheDocument();
    fireEvent.click(button);
    await waitFor(() => expect(calls.send).toHaveBeenCalled());
    const due = dueIn("For homework, x, due January 8.", new Date().toLocaleDateString("en-CA"));
    const { id } = SKILLS72.find((k) => k.name === "Percentages")!;
    expect(calls.send.mock.calls[0][0].homework).toEqual({ skillIds: [id], dueOn: due });
  });

  it("sends nothing when the day can't be read, and says when the words set no homework", async () => {
    const { button } = await open();
    const write = (value: string) =>
      fireEvent.change(screen.getByLabelText("Status"), { target: { value } });
    write("For homework, Ana has a practice set on Percentages, due next Friday.");
    fireEvent.click(button);
    expect(await screen.findByText(/We couldn't read the day/)).toBeInTheDocument();
    expect(calls.send).not.toHaveBeenCalled();
    write("For homework, Ana should read chapter 3.");
    expect(screen.getByText(/names no skill we know/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
  });

  it("stops when the words don't name the ticked homework, and the sentence can be added", async () => {
    const { button } = await open();
    const write = (value: string) =>
      fireEvent.change(screen.getByLabelText("Status"), { target: { value } });
    const note = /Your words don't name this homework: Linear functions\./;
    for (const text of [
      "No homework this week. Enjoy the break!\n\nBest regards,\nDana",
      "Next Steps\n\nHomework: Percentages, due Monday, January 4.",
    ]) {
      write(text);
      fireEvent.click(button);
      fireEvent.click(button);
      expect(screen.getByText(note)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Linear functions/, pressed: true })).toBeVisible();
    }
    expect(calls.send).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Add the sentence" }));
    expect(screen.queryByText(note)).toBeNull();
    const said = (screen.getByLabelText("Status") as HTMLTextAreaElement).value;
    expect(said).toMatch(
      /^Next Steps\n\nFor homework, Ana was assigned .*, due Tuesday, January 5\.\n\nHomework: Perc/
    );
    fireEvent.click(button);
    await waitFor(() => expect(calls.send).toHaveBeenCalledOnce());
    expect(calls.send.mock.calls[0][0]).toMatchObject({
      text: said,
      homework: { dueOn: "2027-01-05" },
    });
  });

  it("says that no parent is connected yet, before Send and after it", async () => {
    const line =
      /No parent is connected yet\. They will see it in their portal when they connect\./;
    await open();
    expect(screen.queryByText(line)).toBeNull();
    cleanup();
    const can = { chat: false, email: false, linked: null };
    calls.draft.mockResolvedValue({ ok: true, value: { ...DRAFT, can } });
    const { button } = await open();
    expect(screen.getByText(line)).toBeInTheDocument();
    fireEvent.click(button);
    expect(await screen.findByText("Ana's status is kept")).toBeInTheDocument();
    expect(screen.getByText(line)).toBeInTheDocument();
    expect(screen.queryByText(/parents have it|In their portal/)).toBeNull();
    cleanup();
    // it reached some who aren't connected any more
    const sentTo = ["portal", "chat"];
    calls.draft.mockResolvedValue({
      ok: true,
      value: { ...DRAFT, can, alreadySent: true, missed: [], sentTo },
    });
    render(<StatusPage bookingId="b1" reviewed={0} onDone={vi.fn()} />);
    expect(await screen.findByText("Ana's parents have it")).toBeInTheDocument();
  });

  it("shows as sent, with no Send, when another page had sent it", async () => {
    const error = "This session's status already went out.";
    calls.send.mockResolvedValue({ ok: false, error, over: "sent" });
    const { button, onSent } = await open();
    const sent = { ...DRAFT, text: "The words that went.", alreadySent: true, missed: [] };
    calls.draft.mockResolvedValue({ ok: true, value: sent });
    fireEvent.click(button);
    await waitFor(() => expect(onSent).toHaveBeenCalled());
    expect(screen.getByText(/It went out already/)).toBeInTheDocument();
    expect(screen.getByLabelText("Status")).toHaveValue("The words that went.");
    expect(screen.queryByRole("button", { name: /^Send/ })).toBeNull();
  });

  it.each([true, false])(
    "says so when other words had gone from another window, and keeps these (parents: %s)",
    async (parents) => {
      const error = "This session's status already went out.";
      const can = parents ? DRAFT.can : { chat: false, email: false, linked: null };
      calls.draft.mockResolvedValue({ ok: true, value: { ...DRAFT, can } });
      calls.send.mockResolvedValue({ ok: false, error, over: "sent" });
      const { button } = await open();
      const mine = `My own words. ${DRAFT.text}`;
      fireEvent.change(screen.getByLabelText("Status"), { target: { value: mine } });
      const sent = { ...DRAFT, can, text: "The words that went.", alreadySent: true, missed: [] };
      calls.draft.mockResolvedValue({ ok: true, value: sent });
      fireEvent.click(button);
      expect(await screen.findByText(/went out already, from another window/)).toBeVisible();
      expect(screen.getByLabelText("Your words here, not sent")).toHaveValue(mine);
      expect(screen.getByLabelText("Status")).toHaveValue("The words that went.");
      expect(screen.getByRole("heading", { name: "This status went out" })).toBeVisible();
      expect(screen.queryByText(/status is kept|parents have it/)).toBeNull();
    }
  );

  it("keeps the green check when the words that went are these", async () => {
    const can = { chat: false, email: false, linked: null };
    calls.draft.mockResolvedValue({ ok: true, value: { ...DRAFT, can } });
    calls.send.mockResolvedValue({ ok: false, error: "x", over: "sent" });
    const { button } = await open();
    const sent = { ...DRAFT, can, alreadySent: true, missed: [] };
    calls.draft.mockResolvedValue({ ok: true, value: sent });
    fireEvent.click(button);
    expect(await screen.findByText("Ana's status is kept")).toBeVisible();
    expect(screen.queryByLabelText("Your words here, not sent")).toBeNull();
    expect(screen.queryByText(/another window/)).toBeNull();
  });

  it("keeps the words when what went can't be read, until it can", async () => {
    calls.send.mockResolvedValue({ ok: false, error: "x", over: "sent" });
    const { button } = await open();
    const mine = `My own words. ${DRAFT.text}`;
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: mine } });
    calls.draft.mockResolvedValueOnce({ ok: false, error: "Try later." });
    const sent = { ...DRAFT, text: "The words that went.", alreadySent: true, missed: [] };
    fireEvent.click(button);
    const again = await screen.findByRole("button", { name: "Try again" });
    calls.draft.mockResolvedValue({ ok: true, value: sent });
    fireEvent.click(again);
    expect(await screen.findByLabelText("Your words here, not sent")).toHaveValue(mine);
    expect(screen.getByLabelText("Status")).toHaveValue("The words that went.");
  });

  it("keeps what is ticked beside words that name no homework", async () => {
    await open();
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "My own words." } });
    await waitFor(() => expect(calls.keep).toHaveBeenCalled(), { timeout: 2500 });
    const ticked = calls.keep.mock.lastCall![0].picks;
    fireEvent.click(screen.getByRole("button", { name: /Linear functions/, pressed: true }));
    await waitFor(() => expect(calls.keep.mock.lastCall![0].picks).not.toEqual(ticked), {
      timeout: 2500,
    });
  });

  it("offers no Send once its session is found canceled", async () => {
    const error = "This session was canceled, so nothing was sent.";
    calls.send.mockResolvedValue({ ok: false, error, over: "off" });
    const { button, onSent } = await open();
    fireEvent.click(button);
    expect(await screen.findByText(error)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Send/ })).toBeNull();
    expect(onSent).not.toHaveBeenCalled();
  });

  it("says it is being written only when it is", () => {
    const wait = new Promise(() => {});
    calls.draft.mockReturnValue(wait);
    const page = { bookingId: "b1", reviewed: 0, onDone: vi.fn() };
    const { rerender } = render(<StatusPage {...page} />);
    expect(screen.getByRole("status")).toHaveTextContent("Opening the status.");
    rerender(<StatusPage {...page} unwritten />);
    expect(screen.getByRole("status")).toHaveTextContent("Writing the status.");
  });

  it("shows the words the parents have when an earlier press had gone", async () => {
    const value = { sent: ["portal", "email"], missed: [], homework: null, earlier: true };
    calls.send.mockResolvedValue({ ok: true, value });
    const { button, onSent } = await open();
    const sent = { ...DRAFT, text: "The words that went.", alreadySent: true, missed: [] };
    calls.draft.mockResolvedValue({ ok: true, value: sent });
    fireEvent.click(button);
    await waitFor(() => expect(onSent).toHaveBeenCalled());
    expect(screen.getByText(/Your earlier press had gone out/)).toBeInTheDocument();
    expect(document.body.innerHTML).toContain("The words that went.");
  });

  it("claims no words for the email when it can't be told which press went", async () => {
    const value = { sent: ["portal", "email"], missed: [], homework: null, earlier: "unsure" };
    calls.send.mockResolvedValue({ ok: true, value });
    const { button, onSent } = await open();
    fireEvent.click(button);
    await waitFor(() => expect(onSent).toHaveBeenCalled());
    expect(screen.getByText(/maybe in other words/)).toBeInTheDocument();
    expect(screen.queryByText(/the words the parents have/)).toBeNull();
  });

  it("sends the ticked homework with it", async () => {
    const { button, onSent } = await open();
    fireEvent.click(button);
    await waitFor(() => expect(onSent).toHaveBeenCalled());
    const { skillIds } = calls.send.mock.calls[0][0].homework;
    expect(skillIds).toEqual(["m-linear-functions"]);
    expect(screen.getByText(/Homework is set, due/)).toBeInTheDocument();
  });

  it("says what the student had already, and not that it is set", async () => {
    calls.send.mockResolvedValue({
      ok: true,
      value: { sent: ["portal"], missed: [], homework: { value: 0 } },
    });
    const { button } = await open();
    fireEvent.click(button);
    expect(await screen.findByText(/Ana already has Linear functions/)).toBeInTheDocument();
    expect(screen.queryByText(/Homework is set/)).toBeNull();
  });

  it("brings the word that it went into sight, over a long status", async () => {
    const real = Element.prototype.scrollIntoView;
    const shown: Element[] = [];
    Element.prototype.scrollIntoView = function () {
      shown.push(this);
    };
    try {
      const { button } = await open();
      fireEvent.click(button);
      await screen.findByText("Ana's parents have it");
      await waitFor(() => expect(shown.at(-1)).toHaveTextContent("Ana's parents have it"));
      // the keyboard too: Send is gone
      expect(screen.getByRole("heading", { name: "Ana's parents have it" })).toHaveFocus();
    } finally {
      Element.prototype.scrollIntoView = real;
    }
  });

  it("goes on to the first skill Show more brings, as the button goes", async () => {
    const more = ["Circle equations", "Percentages", "Transitions", "Inference", "Boundaries"];
    calls.draft.mockResolvedValue({
      ok: true,
      value: { ...DRAFT, others: more.map((skill) => ({ skill, why: "Missed" })) },
    });
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Show 3 more" }));
    expect(screen.getByRole("button", { name: /^Transitions/ })).toHaveFocus();
  });

  it("says which parent's email did not go, and sends that one again", async () => {
    calls.send.mockResolvedValue({
      ok: true,
      value: { sent: ["portal", "email"], missed: ["sam@example.com"] },
    });
    calls.again.mockResolvedValueOnce({ ok: false, error: "That email didn't go." });
    calls.again.mockResolvedValueOnce({ ok: true });
    const { button } = await open();
    fireEvent.click(button);
    expect(await screen.findByText("One email didn't go")).toBeInTheDocument();
    expect(screen.queryByText("Ana's parents have it")).not.toBeInTheDocument();
    const again = () => screen.getByRole("button", { name: "Email sam@example.com again" });
    fireEvent.click(again());
    expect(await screen.findByRole("alert")).toHaveTextContent("That email didn't go.");
    fireEvent.click(again());
    expect(await screen.findByText("Ana's parents have it")).toBeInTheDocument();
    expect(calls.again).toHaveBeenLastCalledWith({ bookingId: "b1", email: "sam@example.com" });
    expect(screen.queryByRole("button", { name: /again$/ })).not.toBeInTheDocument();
  });

  it("offers one that did not go when the status is opened again", async () => {
    calls.draft.mockResolvedValue({
      ok: true,
      value: { ...DRAFT, alreadySent: true, missed: ["sam@example.com"] },
    });
    render(<StatusPage bookingId="b1" reviewed={0} onDone={vi.fn()} />);
    expect(
      await screen.findByRole("button", { name: "Email sam@example.com again" })
    ).toBeInTheDocument();
  });

  it("says when it cannot tell whether every email went", async () => {
    calls.draft.mockResolvedValue({
      ok: true,
      value: { ...DRAFT, alreadySent: true, missed: null },
    });
    render(<StatusPage bookingId="b1" reviewed={0} onDone={vi.fn()} />);
    expect(await screen.findByText(/couldn't check whether every parent/)).toBeInTheDocument();
    expect(screen.queryByText("Ana's parents have it")).not.toBeInTheDocument();
  });

  it("says why it was refused, and the next press asks for both again", async () => {
    calls.send.mockResolvedValueOnce({ ok: false, error: "That didn't send. Try again." });
    const { button } = await open();
    fireEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent("That didn't send. Try again.");
    expect(screen.queryByText(/Homework is set/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Send and set homework" }));
    await screen.findByText("Ana's parents have it");
    expect(calls.send.mock.calls[1]).toEqual(calls.send.mock.calls[0]);
  });

  it("never lets a slow earlier read undo what the tutor changed", async () => {
    let late: (v: unknown) => void = () => {};
    calls.draft
      .mockImplementationOnce(() => new Promise((ok) => (late = ok)))
      .mockResolvedValue({ ok: true, value: DRAFT });
    const { rerender } = render(<StatusPage bookingId="b1" reviewed={0} onDone={vi.fn()} />);
    rerender(<StatusPage bookingId="b1" reviewed={1} onDone={vi.fn()} />);
    const words = await screen.findByRole("textbox");
    fireEvent.change(words, { target: { value: "My own words" } });
    late({ ok: true, value: DRAFT });
    await new Promise((r) => setTimeout(r, 20));
    expect(words).toHaveValue("My own words");
  });
});

describe("a status left behind", () => {
  it("keeps what was typed in the last second, and reads the draft after it when it is opened again", async () => {
    let kept: (v: unknown) => void = () => {};
    calls.keep.mockImplementationOnce(() => new Promise((ok) => (kept = ok)));
    await open();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "One more line" } });
    cleanup();
    expect(calls.keep).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ bookingId: "b1", text: "One more line" })
    );
    render(<StatusPage bookingId="b1" reviewed={0} onDone={vi.fn()} />);
    expect(calls.draft).toHaveBeenCalledTimes(1);
    kept({ ok: true });
    await waitFor(() => expect(calls.draft).toHaveBeenCalledTimes(2));
  });

  it("keeps nothing when nothing was changed, or once it was sent", async () => {
    const { button } = await open();
    fireEvent.click(button);
    await screen.findByText("Ana's parents have it");
    cleanup();
    expect(calls.keep).not.toHaveBeenCalled();
  });

  it("says where one already sent went", async () => {
    calls.draft.mockResolvedValue({
      ok: true,
      value: { ...DRAFT, alreadySent: true, sentTo: ["portal", "chat", "email"] },
    });
    render(<StatusPage bookingId="b1" reviewed={0} onDone={vi.fn()} />);
    expect(await screen.findByText(/In their portal, in Messages, by email/)).toBeInTheDocument();
  });
});

describe("an edit that isn't kept", () => {
  it("is said, and the words go once one is", async () => {
    calls.keep.mockResolvedValueOnce({ ok: false, error: "Your edits weren't kept." });
    await open();
    const words = screen.getByRole("textbox", { name: "Status" });
    fireEvent.change(words, { target: { value: "My own words" } });
    expect(await screen.findByRole("alert", {}, { timeout: 8000 })).toHaveTextContent(
      "Your edits weren't kept."
    );
    fireEvent.change(words, { target: { value: "My own words, again" } });
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument(), {
      timeout: 8000,
    });
    expect(calls.keep).toHaveBeenCalledTimes(2);
  }, 20_000);
});

describe("the session's transcript", () => {
  it("offers nothing to paste or upload, and says nothing without a transcript", async () => {
    const { container } = render(<StatusPage bookingId="b1" reviewed={0} onDone={vi.fn()} />);
    expect(await screen.findAllByRole("textbox")).toHaveLength(1); // the status itself
    expect(container.querySelector('input[type="file"]')).toBeNull();
    expect(screen.queryByText("Session transcript")).not.toBeInTheDocument();
    expect(screen.getByText("Written from Ana's practice")).toBeInTheDocument();
  });

  it("shows the one Zoom sent, and can fetch it again", async () => {
    calls.draft.mockResolvedValue({
      ok: true,
      value: {
        ...DRAFT,
        zoom: true,
        fromTranscript: true,
        polished: true,
        notes: { source: "zoom", body: "Ana: OK, ready.", lines: 1, speakers: ["Ana"] },
      },
    });
    render(<StatusPage bookingId="b1" reviewed={0} onDone={vi.fn()} />);
    expect(await screen.findByText("Session transcript")).toBeInTheDocument();
    expect(screen.getByText("From Zoom: 1 line, Ana")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Get it from Zoom" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: /Fireflies/ })).not.toBeInTheDocument();
    expect(screen.getByText("Written from the transcript")).toBeInTheDocument();
  });
});

describe("what the tutor is told", () => {
  const NOTES = { source: "zoom", body: "Ana: OK.", lines: 1, speakers: ["Ana"] };
  const show = async (value: object) => {
    calls.draft.mockResolvedValueOnce({ ok: true, value: { ...DRAFT, zoom: true, ...value } });
    return open();
  };

  it("while Zoom has not sent the transcript", async () => {
    await show({ why: "soon" });
    expect(screen.getByText(/^Zoom hasn't sent the transcript yet/)).toBeInTheDocument();
  });

  it("when Zoom has none, long after the session", async () => {
    await show({ why: "none" });
    expect(screen.getByText("Zoom has no recording of this session.")).toBeInTheDocument();
  });

  it("when the AI couldn't write it, and it can be tried again without Zoom", async () => {
    await show({ zoom: false, notes: NOTES, fromTranscript: true });
    expect(screen.getByText("Written from Ana's practice")).toBeInTheDocument();
    expect(screen.getByText(/the AI couldn't write from it/)).toBeInTheDocument();
    // still not: it never says that it is written
    calls.draft.mockResolvedValueOnce({
      ok: true,
      value: { ...DRAFT, notes: NOTES, fromTranscript: true },
    });
    fireEvent.click(screen.getByRole("button", { name: "Write it again" }));
    expect(await screen.findByText(/wasn't written from it/)).toBeInTheDocument();
    calls.draft.mockResolvedValueOnce({
      ok: true,
      value: { ...DRAFT, notes: NOTES, fromTranscript: true, polished: true, text: "Better." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Write it again" }));
    expect(await screen.findByText("The status is written from this now.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Write it again" })).not.toBeInTheDocument();
  });
});

describe("a status being written again while the tutor works", () => {
  const ZOOM = {
    ...DRAFT,
    zoom: true,
    notes: { source: "zoom", body: "Ana: OK.", lines: 1, speakers: ["Ana"] },
  };
  /** Opens the page, presses "Get it from Zoom", and gives back what lets the slow draft land. */
  const rewriting = async () => {
    let land: (v: unknown) => void = () => {};
    calls.draft
      .mockResolvedValueOnce({ ok: true, value: ZOOM })
      .mockImplementationOnce(() => new Promise((ok) => (land = ok)));
    calls.fetch.mockResolvedValue({ ok: true });
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Get it from Zoom" }));
    await screen.findByText(/^Writing the status from it/);
    return (
      value: object = { ...ZOOM, text: "From the transcript", fromTranscript: true, polished: true }
    ) => land({ ok: true, value });
  };
  const box = () => screen.getByRole("textbox", { name: "Status" });

  it("puts the new words in when nothing was touched", async () => {
    const land = await rewriting();
    land();
    expect(await screen.findByText("The status is written from this now.")).toBeInTheDocument();
    expect(box()).toHaveValue("From the transcript");
  });

  it("never takes away what the tutor typed meanwhile, and keeps it", async () => {
    const land = await rewriting();
    fireEvent.change(box(), { target: { value: "My own words" } });
    land();
    expect(await screen.findByText(/Your status stays as it is/)).toBeInTheDocument();
    expect(box()).toHaveValue("My own words");
    await waitFor(
      () =>
        expect(calls.keep).toHaveBeenCalledWith(expect.objectContaining({ text: "My own words" })),
      { timeout: 4000 }
    );
  });

  it("fetches a transcript without touching words the tutor changed before", async () => {
    calls.draft
      .mockResolvedValueOnce({ ok: true, value: { ...ZOOM, notes: null } })
      .mockResolvedValueOnce({ ok: true, value: ZOOM });
    calls.fetch.mockResolvedValue({ ok: true });
    await open();
    fireEvent.change(box(), { target: { value: "My own words" } });
    fireEvent.click(screen.getByRole("button", { name: "Get it from Zoom" }));
    expect(await screen.findByText(/Your status stays as it is/)).toBeInTheDocument();
    expect(calls.draft).toHaveBeenLastCalledWith(expect.objectContaining({ fresh: false }));
    expect(box()).toHaveValue("My own words");
    // replacing them is a press of its own, and says so
    calls.draft.mockResolvedValueOnce({
      ok: true,
      value: { ...ZOOM, text: "New.", fromTranscript: true, polished: true },
    });
    fireEvent.click(screen.getByRole("button", { name: "Replace my words with a new status" }));
    await waitFor(() => expect(box()).toHaveValue("New."));
  });

  it("leaves the words as they go out while Send works, and they can be changed again when it didn't go", async () => {
    const land = await rewriting();
    let answer = (_: object) => {};
    calls.send.mockReturnValue(new Promise((r) => (answer = r)));
    fireEvent.click(screen.getByRole("button", { name: "Send and set homework" }));
    await waitFor(() => expect(box()).toHaveAttribute("readonly"));
    land();
    await new Promise((r) => setTimeout(r, 20));
    expect(box()).toHaveValue(DRAFT.text);
    answer({ ok: false, error: "That didn't send. Try again." });
    await screen.findByText("That didn't send. Try again.");
    expect(box()).not.toHaveAttribute("readonly");
  });

  it("can be sent at once, and what was sent stays on the screen", async () => {
    const land = await rewriting();
    fireEvent.click(screen.getByRole("button", { name: "Send and set homework" }));
    await screen.findByText("Ana's parents have it");
    land();
    await new Promise((r) => setTimeout(r, 20));
    expect(box()).toHaveValue(DRAFT.text);
  });

  it("leaves the page as it was when it could not be written", async () => {
    calls.draft
      .mockResolvedValueOnce({ ok: true, value: ZOOM })
      .mockRejectedValueOnce(new Error("offline"));
    calls.fetch.mockResolvedValue({ ok: true });
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Get it from Zoom" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/wasn't written from it/);
    expect(box()).toHaveValue(DRAFT.text);
  });
});
