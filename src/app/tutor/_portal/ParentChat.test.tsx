// @vitest-environment jsdom
// Writing to a parent: words typed while a message is on its way stay in the box, and why one didn't go out is
// still said once the chat is read again. Invented names only.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("./parent-actions", () => ({
  actionParentChat: calls.read,
  actionWriteParent: calls.write,
  actionSettleParent: vi.fn(),
}));
vi.mock("./useQuietRefresh", () => ({ useQuietRefresh: () => () => {} }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ readOnly: false }),
}));

import { ParentTalk } from "./ParentChat";

const family = {
  parentId: "p",
  parent: "Rosa",
  studentId: "s",
  student: "Ana",
  last: null,
  lastMine: false,
  at: null,
  unread: 0,
  waitingSince: null,
};
const box = () => screen.getByRole<HTMLTextAreaElement>("textbox");
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const send = () => fireEvent.click(screen.getByRole("button", { name: "Send" }));

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  calls.read.mockResolvedValue({ ok: true, value: { lines: [], waiting: null } });
  render(<ParentTalk family={family} />);
  await act(async () => {});
});
afterEach(cleanup);

it("keeps what is typed while a message is on its way", async () => {
  let sent: (v: unknown) => void = () => {};
  calls.write.mockImplementationOnce(() => new Promise((ok) => (sent = ok)));
  type("Hello");
  send();
  type("Hello and one more thing");
  await act(async () => sent({ ok: true }));
  expect(box()).toHaveValue("Hello and one more thing");
  calls.write.mockResolvedValue({ ok: true });
  await act(async () => send());
  expect(box()).toHaveValue("");
});

it("still says a message didn't go out after the chat is read again", async () => {
  calls.write.mockResolvedValue({ ok: false, error: "That didn't send." });
  type("Hello");
  await act(async () => send());
  await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
  expect(calls.read.mock.calls.length).toBeGreaterThan(1);
  expect(screen.getByRole("alert")).toHaveTextContent("That didn't send.");
  expect(box()).toHaveValue("Hello");
});

it("stays at the newest message when the window gets smaller", async () => {
  cleanup();
  let resized = () => {};
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(tell: () => void) {
        resized = tell;
      }
      observe() {}
      disconnect() {}
    }
  );
  let tall = 400;
  const size = vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(() => tall);
  const line = { id: "1", from: "parent", at: "2027-01-01T12:00:00Z", readAt: "x", body: "Hi" };
  calls.read.mockResolvedValue({ ok: true, value: { lines: [line], waiting: null } });
  render(<ParentTalk family={family} />);
  await act(async () => {});
  const flow = screen.getByText("Hi").closest("[data-msg]")!.parentElement!.parentElement!;
  expect(flow.scrollTop).toBe(400);
  // narrower, the same words take more lines
  tall = 900;
  act(() => resized());
  expect(flow.scrollTop).toBe(900);
  size.mockRestore();
  vi.unstubAllGlobals();
});

it("keeps a text too long for one message whole, says by how much, and sends it once it fits", async () => {
  calls.write.mockClear().mockResolvedValue({ ok: true });
  expect(box()).not.toHaveAttribute("maxlength");
  type("a".repeat(4012));
  expect(box().value).toHaveLength(4012);
  expect(screen.getByRole("status")).toHaveTextContent(
    "12 characters too long. One message can hold 4,000."
  );
  expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  fireEvent.submit(box().closest("form")!);
  expect(calls.write).not.toHaveBeenCalled();
  type("a".repeat(4000));
  expect(screen.queryByText(/too long/)).toBeNull();
  await act(async () => send());
  expect(calls.write).toHaveBeenCalledOnce();
});

it("has the words begun there still, after another chat and after a reload", async () => {
  const { unsent } = await import("@/app/dashboard/student/_portal/chatUnsent");
  const { drafts } = await import("@/app/dashboard/student/_portal/chatStore");
  const again = async () => {
    cleanup();
    render(<ParentTalk family={family} />);
    await act(async () => {});
  };
  unsent.account("tutor@x.co");
  type("Ana did well on");
  await again();
  expect(box()).toHaveValue("Ana did well on");
  // as the browser kept it
  const kept = sessionStorage.getItem("kp-chat-unsent")!;
  unsent.account(null);
  sessionStorage.setItem("kp-chat-unsent", kept);
  expect(drafts.size).toBe(0);
  unsent.account("tutor@x.co");
  await again();
  expect(box()).toHaveValue("Ana did well on");
  type("");
  expect(sessionStorage.getItem("kp-chat-unsent")).toBeNull();
});
