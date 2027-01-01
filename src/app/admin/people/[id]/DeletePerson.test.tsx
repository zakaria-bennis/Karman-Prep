// @vitest-environment jsdom
// The sheet that deletes a person: what it ends for an outside tutor's students is read before the button, and one
// whose data went already has only their sign-in left to delete.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  del: vi.fn(async (..._a: unknown[]) => ({ ok: true })),
  go: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: m.go, refresh: vi.fn() }) }));
vi.mock("../erase-action", () => ({ deletePerson: m.del }));
import { endsWords } from "@/lib/admin/portal/ends-words";
import { DOUBLE_MS } from "../../_portal/client";
import { DeletePerson } from "./DeletePerson";

beforeEach(() => vi.clearAllMocks());
const sheet = (over: Partial<Parameters<typeof DeletePerson>[0]> = {}) => {
  render(
    <DeletePerson
      userId="u1"
      name="Theo Marsh"
      email="theo@example.com"
      role="affiliate_tutor"
      {...over}
    />
  );
  fireEvent.click(screen.getAllByRole("button")[0]);
};

it("says what ends for their students before the button", () => {
  const ends = endsWords({ students: 12, sessions: 1 })!;
  expect(ends).toBe(
    "The 12 students on their code lose the Pro it gives them, at once. The 1 session they have coming up is deleted."
  );
  sheet({ ends });
  const words = screen.getByText(ends);
  const button = screen.getByRole("button", { name: "Delete for good" });
  expect(words.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(button).toBeDisabled();
});

it("says nothing ends when nothing does, and never takes a failed read for nobody", () => {
  expect(endsWords({ students: 0, sessions: 0 })).toBeNull();
  expect(endsWords(null)).toMatch(/could not check their students/);
});

it("asks for no typing once their data is gone: it finishes the sign-in", async () => {
  const email = "deleted-u1@deleted.invalid";
  sheet({ email, name: "Deleted person" });
  expect(screen.queryByRole("textbox")).toBeNull();
  // the second half of the press that opened it answers nothing
  fireEvent.click(screen.getByRole("button", { name: "Delete for good" }));
  expect(m.del).not.toHaveBeenCalled();
  const now = Date.now.bind(Date);
  const clock = vi.spyOn(Date, "now").mockImplementation(() => now() + DOUBLE_MS + 1);
  fireEvent.click(screen.getByRole("button", { name: "Delete for good" }));
  clock.mockRestore();
  await waitFor(() => expect(m.del).toHaveBeenCalledWith({ userId: "u1", email }));
});
