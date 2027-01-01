// @vitest-environment jsdom
// A parent who wrote and was unlinked from the student since: the conversation opens, can be cleared from the
// list, and does not offer a reply that would reach nobody.
import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  linked: vi.fn(),
  thread: vi.fn(),
  triage: vi.fn(async () => new Map()),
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
  loadDrafts: async () => [],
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
vi.mock("../../actions", () => ({}));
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
