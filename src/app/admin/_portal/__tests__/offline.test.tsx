// @vitest-environment jsdom
// With no connection the page stays as it is: a refresh that fails makes the router load the whole page again, and what
// he typed went with it.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ refresh: vi.fn(), flag: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh, push: vi.fn() }) }));
vi.mock("../../bank/actions", () => ({ flagQuestion: m.flag, resolveFlag: vi.fn() }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({ QuizShell: () => null }));
import QuestionPreview from "../../bank/[id]/QuestionPreview";

const press = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const words = () => screen.getByRole<HTMLTextAreaElement>("textbox");
beforeEach(() => {
  vi.resetAllMocks();
  render(
    <QuestionPreview
      question={{ id: "q1", subject: "math" } as never}
      review={{ correct_answer: "A" } as never}
      facts={[]}
      flags={[]}
      reasons={[{ value: "wrong_answer", label: "The answer is wrong" }]}
    />
  );
  press(/Flag/);
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "wrong_answer" } });
  fireEvent.change(words(), { target: { value: "B is right too" } });
});
afterEach(cleanup);

it("says a flag did not go through, keeps the reason and leaves the page alone", async () => {
  m.flag.mockRejectedValue(new TypeError("Failed to fetch"));
  press(/Flag it/);
  expect(await screen.findByText("That did not go through. Try again.")).toBeInTheDocument();
  expect(words().value).toBe("B is right too");
  expect(m.refresh).not.toHaveBeenCalled();
});

it("reads the page again once an answer came, a refusal too", async () => {
  m.flag.mockResolvedValue({ ok: false, error: "No." });
  press(/Flag it/);
  await waitFor(() => expect(m.refresh).toHaveBeenCalled());
});
