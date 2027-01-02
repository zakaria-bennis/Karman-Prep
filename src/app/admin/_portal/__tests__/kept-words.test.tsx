// @vitest-environment jsdom
// Words typed in an admin box are there when he comes back to the same thing, and nowhere else. Invented people.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ decide: vi.fn(), warn: vi.fn(), save: vi.fn(), days: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("../../claims/actions", () => ({ decideProClaim: m.decide }));
vi.mock("../../moderation/actions", () => ({
  aboutSender: async () => null,
  warnSender: m.warn,
  letThrough: vi.fn(),
  keepOut: vi.fn(),
}));
vi.mock("../../workshops/actions", () => ({ saveWorkshop: m.save }));
vi.mock("../../cohorts/day-actions", () => ({ addClassDays: m.days }));
import ProClaimDecision from "../../claims/ProClaimDecision";
import { AddDays } from "../../cohorts/ClassDays";
import { HeldList } from "../../moderation/Held";
import WorkshopFields from "../../workshops/WorkshopFields";
import { sayYes } from "./say-yes";

beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
});
afterEach(cleanup);

const held = (id: string) => ({
  kind: "chat" as const,
  id,
  said: "Give me your number",
  question: null,
  pictures: [],
  why: null,
  at: "2026-12-30T10:00:00Z",
  sender: { id: "u", name: "Maya", warnings: 0 },
  to: "Tuesday",
});
const cases: [string, string | null, string, (id: string) => ReactElement][] = [
  ["why a claim is refused", "Refuse", "A reason", (id) => <ProClaimDecision id={id} who="Ava" />],
  [
    "a warning",
    "Warn",
    "Be kind",
    (id) => <HeldList list={[held(id)]} kept={false} searched={false} />,
  ],
  [
    "a workshop's topic",
    null,
    "Commas",
    (id) => <WorkshopFields which={{ id }} title="" hostId={null} joinUrl={null} hosts={[]} />,
  ],
  ["new class days", "Add class days", "18:30", (id) => <AddDays cohortId={id} left={4} />],
];
it.each(cases)("keeps %s", (_, open, words, page) => {
  const draw = (id: string) => {
    cleanup();
    render(page(id));
    const row = screen.queryByRole("button", { name: /Give me your number/ });
    if (row) fireEvent.click(row);
    if (open) fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${open}`) }));
    return [...document.querySelectorAll<HTMLInputElement>("textarea, input")].find(
      (f) => f.tagName === "TEXTAREA" || f.type === (words.includes(":") ? "time" : "text")
    )!;
  };
  const first = draw("one");
  const before = first.value;
  fireEvent.change(first, { target: { value: words } });
  expect(draw("two").value).toBe(before);
  expect(draw("one").value).toBe(words);
});

it("refuses a Pro claim only after it asked whose", async () => {
  m.decide.mockResolvedValue({ ok: true });
  render(<ProClaimDecision id="c" who="Ava West" />);
  fireEvent.click(screen.getByRole("button", { name: "Refuse" }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "No sittings yet" } });
  const go = screen.getAllByRole("button", { name: /^Refuse/ }).at(-1)!;
  fireEvent.click(go);
  expect(m.decide).not.toHaveBeenCalled();
  await sayYes("Refuse the claim of Ava West?", "Refuse it");
  await waitFor(() => expect(m.decide).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(window.sessionStorage.length).toBe(0));
});
