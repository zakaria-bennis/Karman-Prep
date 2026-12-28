// @vitest-environment jsdom
// Sending a status: the homework ticked is set first, so the parents are never told of homework that
// was not; a failed send never sets it twice; and "didn't come" ends it with no status. Invented
// names only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const calls = vi.hoisted(() => ({
  assign: vi.fn(),
  send: vi.fn(),
  draft: vi.fn(),
  fetch: vi.fn(),
  noShow: vi.fn(),
  keep: vi.fn(),
  order: [] as string[],
}));
vi.mock("./actions", () => ({ actionAssign: calls.assign }));
vi.mock("./status-actions", () => ({
  actionFetchTranscript: calls.fetch,
  actionKeepStatus: calls.keep,
  actionNoShow: calls.noShow,
  actionSendStatus: calls.send,
}));
vi.mock("./ask-status", () => ({ askStatus: calls.draft }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ readOnly: false }),
}));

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
  nextAt: null,
  notes: null,
  zoom: false,
  fireflies: false,
  fromTranscript: false,
  polished: false,
  alreadySent: false,
  edited: false,
};
const open = async () => {
  const onSent = vi.fn();
  render(<StatusPage bookingId="b1" reviewed={0} onDone={vi.fn()} onSent={onSent} />);
  return { onSent, button: await screen.findByRole("button", { name: "Send and set homework" }) };
};

beforeEach(() => {
  vi.clearAllMocks();
  calls.order.length = 0;
  calls.draft.mockResolvedValue({ ok: true, value: DRAFT });
  calls.keep.mockResolvedValue({ ok: true });
  calls.assign.mockImplementation(
    async () => (calls.order.push("homework"), { ok: true, value: 1 })
  );
  calls.send.mockImplementation(
    async () => (calls.order.push("status"), { ok: true, value: ["portal"] })
  );
});
afterEach(cleanup);

describe("sending a status", () => {
  it("sets the ticked homework, then sends", async () => {
    const { button, onSent } = await open();
    fireEvent.click(button);
    await waitFor(() => expect(onSent).toHaveBeenCalled());
    expect(calls.order).toEqual(["homework", "status"]);
    expect(calls.assign).toHaveBeenCalledWith(
      expect.objectContaining({ studentClerkId: "s1", skillIds: ["m-linear-functions"] })
    );
  });

  it("sends nothing when the homework was not set, and says so", async () => {
    calls.assign.mockResolvedValue({ ok: false, error: "The homework wasn't saved. Try again." });
    const { button } = await open();
    fireEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Nothing was sent/);
    expect(calls.send).not.toHaveBeenCalled();
  });

  it("does not set the homework again when only the send failed", async () => {
    calls.send.mockResolvedValueOnce({ ok: false, error: "That didn't send. Try again." });
    const { button, onSent } = await open();
    fireEvent.click(button);
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(onSent).toHaveBeenCalled());
    expect(calls.assign).toHaveBeenCalledTimes(1);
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
    expect(screen.getByText("Written from the session")).toBeInTheDocument();
  });

  it("shows the one Zoom sent, and can fetch it again", async () => {
    calls.draft.mockResolvedValue({
      ok: true,
      value: {
        ...DRAFT,
        zoom: true,
        fromTranscript: true,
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

describe("a draft that takes long", () => {
  const ZOOM = { ...DRAFT, zoom: true };
  const again = { ok: true, value: { ...ZOOM, text: "Written again" } };
  /** Opens a status, then has it written again from Zoom; answers with how to let that end. */
  const rewriting = async () => {
    let end: (v: unknown) => void = () => {};
    calls.fetch.mockResolvedValue({ ok: true });
    calls.draft
      .mockResolvedValueOnce({ ok: true, value: ZOOM })
      .mockImplementationOnce(() => new Promise((ok) => (end = ok)));
    const { onSent } = await open();
    fireEvent.click(screen.getByRole("button", { name: "Get it from Zoom" }));
    await waitFor(() => expect(calls.draft).toHaveBeenCalledTimes(2));
    return { onSent, end: (v: unknown) => end(v), words: screen.getByRole("textbox") };
  };

  it("says it is being written, once it is slow", async () => {
    calls.draft.mockReturnValue(new Promise(() => {}));
    render(<StatusPage bookingId="b1" reviewed={0} onDone={vi.fn()} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(await screen.findByRole("status", {}, { timeout: 4000 })).toHaveTextContent(
      "Writing the status from the session."
    );
  });

  it("is on the screen once written again", async () => {
    const { end, words } = await rewriting();
    end(again);
    await waitFor(() => expect(words).toHaveValue("Written again"));
    expect(screen.getByText("The status is written from this now.")).toBeInTheDocument();
  });

  it("never replaces what the tutor typed meanwhile", async () => {
    const { end, words } = await rewriting();
    fireEvent.change(words, { target: { value: "My own words" } });
    end(again);
    expect(await screen.findByText("Your own words are kept.")).toBeInTheDocument();
    expect(words).toHaveValue("My own words");
  });

  it("does not hold up Send, and what was sent stays on the screen", async () => {
    const { end, words, onSent } = await rewriting();
    fireEvent.click(screen.getByRole("button", { name: "Send and set homework" }));
    await waitFor(() => expect(onSent).toHaveBeenCalled());
    end(again);
    await new Promise((r) => setTimeout(r, 20));
    expect(words).toHaveValue(DRAFT.text);
  });

  it("leaves the words that are there when the rewrite fails", async () => {
    const { end, words } = await rewriting();
    end({ ok: false, error: "no" });
    expect(await screen.findByText(/wasn't written again/)).toBeInTheDocument();
    expect(words).toHaveValue(DRAFT.text);
  });
});
