// @vitest-environment jsdom
// A parent who wrote and was unlinked from the student since: the conversation opens, can be cleared from the
// list, and does not offer a reply that would reach nobody.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  linked: vi.fn(),
  thread: vi.fn(),
  triage: vi.fn(async () => new Map()),
  send: vi.fn(),
  drafts: vi.fn(async () => [] as unknown[]),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
  notFound: () => {
    throw new Error("not found");
  },
}));
vi.mock("@/lib/admin/portal/guard", () => ({ adminPage: async () => ({}) }));
vi.mock("@/lib/message-assistant/server", () => ({
  isAssistantOn: () => false,
  loadDrafts: m.drafts,
  loadTriage: m.triage,
}));
vi.mock("@/lib/plans/resolve", () => ({ getPlan: async () => ({ planId: "free" }) }));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }),
  }),
}));
vi.mock("@/lib/tutor-parent/server", () => ({ supportContext: async () => null }));
vi.mock("@/lib/parent/messages", () => ({
  familyNames: async () => ({ parent: "Rachel Kim", student: "Kip Walker" }),
  isLinkedFamily: m.linked,
  loadFamilyThread: m.thread,
}));
vi.mock("../../actions", () => ({ sendReply: m.send, redraft: vi.fn() }));
import Page from "./page";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const open = async () =>
  render(await Page({ params: Promise.resolve({ parentId: id(1), studentId: id(2) }) }));
const said = {
  id: "m",
  from: "parent",
  kind: "message",
  body: "Is Kip on track?",
  status: "open",
  createdAt: "2026-12-20T18:00:00Z",
  sessionStartsAt: null,
  authorName: null,
};

beforeEach(() => void m.triage.mockResolvedValue(new Map()));

it("opens for a family that is no longer linked, with no reply box", async () => {
  m.linked.mockResolvedValue(false);
  m.thread.mockResolvedValue([said]);
  await open();
  expect(screen.getByText("Is Kip on track?")).toBeTruthy();
  expect(screen.getByText(/no longer linked/)).toBeTruthy();
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.getByRole("button", { name: "No reply needed" })).toBeTruthy();
});

it("can be cleared when only the assistant's word keeps it waiting", async () => {
  m.linked.mockResolvedValue(true);
  m.thread.mockResolvedValue([{ ...said, status: "handled" }]);
  m.triage.mockResolvedValue(
    new Map([[`${id(1)}:${id(2)}`, { state: "needs_you", asking: null, summary: "x" }]])
  );
  await open();
  expect(screen.getByRole("textbox")).toBeTruthy();
  expect(screen.getByRole("button", { name: "No reply needed" })).toBeTruthy();
});

it("two people who never wrote are still not found", async () => {
  m.linked.mockResolvedValue(false);
  m.thread.mockResolvedValue([]);
  await expect(open()).rejects.toThrow("not found");
});

it("a long conversation opens at its newest message and says that older ones are not shown", async () => {
  Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
    configurable: true,
    get: () => 9000,
  });
  m.linked.mockResolvedValue(true);
  m.thread.mockResolvedValue(
    Array.from({ length: 200 }, (_, i) => ({ ...said, id: `m${i}`, body: `Line ${i}` }))
  );
  await open();
  expect(screen.getByRole("list", { name: "Messages" }).scrollTop).toBe(9000);
  expect(screen.getByText("The newest 200 are shown")).toBeTruthy();
});

it("keeps a half-typed reply for that family alone, until it is sent", async () => {
  window.sessionStorage.clear();
  m.linked.mockResolvedValue(true);
  m.thread.mockResolvedValue([said]);
  const reply = () => screen.getByRole<HTMLTextAreaElement>("textbox");
  cleanup();
  await open();
  fireEvent.change(reply(), { target: { value: "Yes, he is" } });
  cleanup();
  render(await Page({ params: Promise.resolve({ parentId: id(1), studentId: id(3) }) }));
  expect(reply().value).toBe("");
  cleanup();
  await open();
  expect(reply().value).toBe("Yes, he is");
  m.send.mockResolvedValue({ ok: true });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await waitFor(() => expect(reply().value).toBe(""));
  cleanup();
  await open();
  expect(reply().value).toBe("");
});

it("shows the assistant's draft while he has typed nothing, and his own words over it", async () => {
  window.sessionStorage.clear();
  m.linked.mockResolvedValue(true);
  m.thread.mockResolvedValue([said]);
  m.drafts.mockResolvedValue([
    { id: "d", draft: "Kip is on track.", status: "drafted", createdAt: "2026-12-20T18:00:00Z" },
  ]);
  cleanup();
  await open();
  const box = screen.getByLabelText<HTMLTextAreaElement>("Suggested reply");
  expect(box.value).toBe("Kip is on track.");
  fireEvent.change(box, { target: { value: "He is, and he asked about Friday." } });
  cleanup();
  await open();
  expect(screen.getByLabelText<HTMLTextAreaElement>(/^Your reply to/).value).toBe(
    "He is, and he asked about Friday."
  );
  m.drafts.mockResolvedValue([]);
});
