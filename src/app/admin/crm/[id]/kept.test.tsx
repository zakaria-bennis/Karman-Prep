// @vitest-environment jsdom
// A lead's note and follow-up, half typed, are there when he comes back, and only on that lead. Invented people.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ note: vi.fn(), task: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../actions", () => ({ crmAddNote: m.note, crmAddTask: m.task }));
import { FollowUps, Notes } from "./Editors";

beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
  m.note.mockResolvedValue({ ok: true });
  m.task.mockResolvedValue({ ok: true });
});
afterEach(cleanup);

it.each([
  ["New note", "Save note", (who: string) => <Notes contactKey={who} notes={[]} />],
  [
    "What to do",
    "Add it",
    (who: string) => <FollowUps contactKey={who} tasks={[]} today="2026-12-30" />,
  ],
] as const)("keeps %s for its own lead until it is saved", async (name, save, form) => {
  const field = () => screen.getByLabelText<HTMLInputElement>(name);
  const open = (who: string) => {
    cleanup();
    render(form(who));
  };
  open("maya@example.com");
  fireEvent.change(field(), { target: { value: "Call the mother" } });
  open("leo@example.com");
  expect(field().value).toBe("");
  open("maya@example.com");
  expect(field().value).toBe("Call the mother");
  fireEvent.click(screen.getByRole("button", { name: save }));
  await waitFor(() => expect(field().value).toBe(""));
  expect(window.sessionStorage.length).toBe(0);
});
