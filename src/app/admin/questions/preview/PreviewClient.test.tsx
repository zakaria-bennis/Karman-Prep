// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PreviewQuestionWithLineage } from "./types";

const actions = vi.hoisted(() => ({
  approve: vi.fn(),
  reject: vi.fn(),
  flag: vi.fn(),
  back: vi.fn(),
  changes: vi.fn().mockResolvedValue([]),
}));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push }) }));
vi.mock("@/app/admin/actions", () => ({
  actionApproveQuestion: actions.approve,
  actionFlagQuestion: actions.flag,
  actionBulkApproveQuestions: vi.fn(),
  actionGetChangedFieldsSet: actions.changes,
}));
vi.mock("server-only", () => ({}));
vi.mock("./actions", () => ({ rejectPreviewed: actions.reject, bringBack: actions.back }));
vi.mock("@/app/admin/inspector-edit-actions", () => ({ actionUpdatePreviewQuestion: vi.fn() }));
vi.mock("./QuestionPreview", () => ({
  QuestionPreview: ({ q }: { q: PreviewQuestionWithLineage }) => <h1>{q.question_text}</h1>,
}));
import PreviewClient from "./PreviewClient";
import { sayYes } from "@/app/admin/_portal/__tests__/say-yes";
import { readList, type Params } from "@/lib/admin/question-list";

/** One page of the bank, as the server hands it over. */
const Page = ({
  rows,
  at = {},
  ...p
}: { rows: PreviewQuestionWithLineage[]; at?: Params } & Partial<{
  total: number;
  pages: number;
  from: number;
  rejected: boolean;
}>) => (
  <PreviewClient
    initial={rows}
    list={readList(at)}
    total={p.total ?? rows.length}
    pages={p.pages ?? 1}
    from={p.from ?? 0}
    rejected={p.rejected}
    files={["made-up.pdf"]}
  />
);

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  push.mockReset();
  window.matchMedia = vi.fn().mockReturnValue({ matches: true });
  HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);
const rows = [1, 2, 3].map((number) => ({
  id: `q-${number}`,
  question_text: `Question fixture ${number}`,
  subject: "math",
  domain: "Algebra",
  import_status: number === 3 ? "needs_review" : "ok",
  answer_choices: [],
  sourceLineage: null,
})) as unknown as PreviewQuestionWithLineage[];

describe("full preview selected-question navigation", () => {
  it.each([true, false])(
    "takes a successful ID jump to the phone question with the list open=%s",
    async (listOpen) => {
      const user = userEvent.setup();
      render(<Page rows={rows} />);
      await screen.findByRole("heading", { name: "Question fixture 1" });
      if (listOpen) await user.click(screen.getByRole("button", { name: "Browse questions" }));
      const idInput = screen.getByLabelText("Jump to question ID");
      await user.type(idInput, "q-2{Enter}");
      expect(screen.getByRole("heading", { name: "Question fixture 2" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Browse questions" })).toHaveAttribute(
        "aria-expanded",
        "false"
      );
      const question = screen.getByRole("region", { name: "Question workspace" });
      expect(question).toHaveFocus();
      expect(question.scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "instant" });
      expect(screen.getByRole("status")).toHaveTextContent("Question opened.");
      // Jumping to the same item must still return focus to its content.
      await user.click(idInput);
      await user.keyboard("{Enter}");
      expect(question).toHaveFocus();
      expect(question.scrollIntoView).toHaveBeenCalledTimes(2);
    }
  );

  it.each(["keyboard", "button"])(
    "keeps the list, selection, filters and input focus when what was typed is not an ID via %s",
    async (method) => {
      const user = userEvent.setup();
      render(<Page rows={rows} />);
      await screen.findByRole("heading", { name: "Question fixture 1" });
      await user.click(screen.getByRole("button", { name: "Browse questions" }));
      const idInput = screen.getByLabelText("Jump to question ID");
      await user.type(idInput, "not-loaded");
      if (method === "keyboard") await user.keyboard("{Enter}");
      else await user.click(screen.getByRole("button", { name: "Jump" }));
      expect(screen.getByRole("heading", { name: "Question fixture 1" })).toBeTruthy();
      expect(push).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Hide question list" })).toHaveAttribute(
        "aria-expanded",
        "true"
      );
      expect(idInput).toHaveFocus();
      expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
      expect(screen.getByRole("status")).toHaveTextContent("That is not a question ID.");
    }
  );

  it("focuses the selected question without phone scrolling on desktop", async () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: false });
    const user = userEvent.setup();
    render(<Page rows={rows} />);
    await screen.findByRole("heading", { name: "Question fixture 1" });
    await user.type(screen.getByLabelText("Jump to question ID"), "q-2{Enter}");
    expect(screen.getByRole("region", { name: "Question workspace" })).toHaveFocus();
    expect(screen.getByRole("heading", { name: "Question fixture 2" })).toBeTruthy();
    expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
  });

  it("advances repeatedly with the keyboard", async () => {
    render(<Page rows={rows} />);
    expect(await screen.findByRole("heading", { name: "Question fixture 1" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByRole("heading", { name: "Question fixture 2" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByRole("heading", { name: "Question fixture 3" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(screen.getByRole("heading", { name: "Question fixture 2" })).toBeTruthy();
    expect(actions.approve).not.toHaveBeenCalled();
    expect(actions.reject).not.toHaveBeenCalled();
  });

  it("asks the server for another list, and counts the whole of it", async () => {
    const user = userEvent.setup();
    render(
      <Page
        rows={rows}
        at={{ source_pdf: "made-up.pdf", page: "2" }}
        total={41408}
        pages={415}
        from={100}
      />
    );
    expect(await screen.findByText("101")).toBeTruthy();
    expect(screen.getByText(/of 41,408/)).toBeTruthy();
    expect(screen.queryByText("needs_review")).toBeNull();
    await user.selectOptions(screen.getByLabelText("Question status"), "needs_review");
    expect(push).toHaveBeenLastCalledWith(
      "/admin/questions/preview?status=needs_review&source_pdf=made-up.pdf"
    );
    const far = "00000000-0000-4000-8000-00000000000a";
    await user.type(screen.getByLabelText("Jump to question ID"), `${far}{Enter}`);
    expect(push).toHaveBeenLastCalledWith(`/admin/questions/preview?id=${far}`);
  });

  it("steps over the edge of a page to the next one, at its first question", async () => {
    const { rerender } = render(<Page rows={rows.slice(0, 2)} total={3} pages={2} />);
    await screen.findByRole("heading", { name: "Question fixture 1" });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(push).toHaveBeenLastCalledWith("/admin/questions/preview?page=2");
    rerender(<Page rows={rows.slice(2)} at={{ page: "2" }} total={3} pages={2} from={2} />);
    expect(screen.getByRole("heading", { name: "Question fixture 3" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(push).toHaveBeenLastCalledWith("/admin/questions/preview");
    rerender(<Page rows={rows.slice(0, 2)} total={3} pages={2} />);
    expect(screen.getByRole("heading", { name: "Question fixture 2" })).toBeTruthy();
  });
});

it("the width that is on looks chosen, and so does an open panel", async () => {
  const user = userEvent.setup();
  render(<Page rows={rows} />);
  await screen.findByRole("heading", { name: "Question fixture 1" });
  const chosen = () =>
    within(screen.getByRole("group", { name: "Width" }))
      .getAllByRole("button")
      .filter((b) => b.style.boxShadow)
      .map((b) => [b.textContent, b.getAttribute("aria-pressed")]);
  await user.click(screen.getByRole("button", { name: "Full" }));
  expect(chosen()).toEqual([["Full", "true"]]);
  await user.click(screen.getByRole("button", { name: "Mobile" }));
  expect(chosen()).toEqual([["Mobile", "true"]]);
  const hints = screen.getByRole("button", { name: "Hints" });
  const wasOpen = hints.getAttribute("aria-pressed") === "true";
  expect(!!hints.style.boxShadow).toBe(wasOpen);
  await user.click(hints);
  expect(!!hints.style.boxShadow).toBe(!wasOpen);
});

describe("what a press did is said beside it", () => {
  const say = "Archived. Students have answered it, so it can’t be deleted.";

  const key = (k: string) => fireEvent.keyDown(window, { key: k });
  const shown = () => screen.findByRole("heading", { name: "Question fixture 1" });

  it.each([
    ["d", "Rejection reason", "Flag note"],
    ["s", "Flag note", "Rejection reason"],
  ])(
    "the key %s opens the box its button opens, and does nothing by itself",
    async (k, box, no) => {
      actions.reject.mockReset();
      actions.flag.mockReset();
      actions.approve.mockReset();
      render(<Page rows={rows} />);
      await shown();
      key(k);
      expect(screen.getByLabelText(box)).toHaveFocus();
      expect(screen.queryByLabelText(no)).toBeNull();
      // Approve waits while a box is open, and so does its key
      expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
      key("a");
      for (const act of [actions.reject, actions.flag, actions.approve])
        expect(act).not.toHaveBeenCalled();
    }
  );

  it("the reject key brings an archived question back, as the button there does", async () => {
    actions.reject.mockReset();
    render(<Page rows={[{ ...rows[0], archived_at: "2027-01-01T00:00:00Z" }]} />);
    await shown();
    key("d");
    expect(await screen.findByRole("dialog", { name: "Bring this question back?" })).toBeTruthy();
    expect(screen.queryByLabelText("Rejection reason")).toBeNull();
    expect(actions.reject).not.toHaveBeenCalled();
  });

  it("keeps why for its own question, and the next one opens without a box", async () => {
    const user = userEvent.setup();
    render(<Page rows={rows} />);
    await shown();
    await user.click(screen.getByRole("button", { name: "Flag" }));
    await user.type(screen.getByLabelText("Flag note"), "Odd figure");
    key("ArrowRight");
    await screen.findByRole("heading", { name: "Question fixture 2" });
    expect(screen.queryByLabelText("Flag note")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Flag" }));
    expect(screen.getByLabelText("Flag note")).toHaveValue("");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    key("ArrowLeft");
    await shown();
    await user.click(screen.getByRole("button", { name: "Flag" }));
    expect(screen.getByLabelText("Flag note")).toHaveValue("Odd figure");
  });

  it("says that a rejected question was rejected, with the way to it", () => {
    const id = "00000000-0000-4000-8000-00000000000a";
    const { rerender } = render(<Page rows={[]} at={{ id }} rejected />);
    expect(screen.queryByText("No question has that ID.")).toBeNull();
    expect(screen.getByText(/You rejected this question/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open Rejected questions" })).toHaveAttribute(
      "href",
      "/admin/questions/rejected"
    );
    rerender(<Page rows={[]} at={{ id }} />);
    expect(screen.getByText("No question has that ID.")).toBeTruthy();
  });

  it("says that a flagged question of a practice exam stays", async () => {
    actions.flag.mockResolvedValue({ held: [], say: "It stays. It is in a practice exam." });
    const user = userEvent.setup();
    render(<Page rows={rows} />);
    await screen.findByRole("heading", { name: "Question fixture 1" });
    await user.click(screen.getByRole("button", { name: "Flag" }));
    await user.type(screen.getByLabelText("Flag note"), "Odd{Enter}");
    expect(await screen.findByText("It stays. It is in a practice exam.")).toBeVisible();
    expect(screen.queryByText(/^Flagged/)).toBeNull();
  });

  it.each([
    [{ done: ["q-1"], say }, "Question fixture 2"],
    [{ done: [], say: "It stays. It is in a practice exam." }, "Question fixture 1"],
  ])("says what became of a rejected question, under it", async (answer, next) => {
    actions.reject.mockReset().mockResolvedValue(answer);
    const user = userEvent.setup();
    render(<Page rows={rows} />);
    await screen.findByRole("heading", { name: "Question fixture 1" });
    await user.click(screen.getByRole("button", { name: "Reject" }));
    await user.type(screen.getByLabelText("Rejection reason"), "Two right answers{Enter}");
    const line = await screen.findByText(answer.say);
    expect(actions.reject).toHaveBeenCalledWith({ ids: ["q-1"], reason: "Two right answers" });
    expect(line).toHaveAttribute("aria-live", "polite");
    // the same bar as the button, and the keyboard is there
    expect(line.parentElement!.contains(screen.getByRole("button", { name: "Reject" }))).toBe(true);
    expect(document.activeElement).toBe(line);
    expect(screen.getByRole("heading", { name: next })).toBeTruthy();
  });

  it("says a failure there too", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    actions.reject.mockReset().mockRejectedValue(new Error("down"));
    render(<Page rows={rows} />);
    await shown();
    key("d");
    fireEvent.keyDown(screen.getByLabelText("Rejection reason"), { key: "Enter" });
    expect(await screen.findByText("That did not go through. Try again.")).toHaveAttribute(
      "data-said",
      "err"
    );
  });

  it("keeps the typed reason of a flag that did not go through", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    actions.flag.mockReset().mockRejectedValue(new Error("23514"));
    const user = userEvent.setup();
    render(<Page rows={rows} />);
    await screen.findByRole("heading", { name: "Question fixture 1" });
    await user.click(screen.getByRole("button", { name: "Flag" }));
    await user.type(screen.getByLabelText("Flag note"), "Odd figure{Enter}");
    await screen.findByText("That did not go through. Try again.");
    expect(screen.getByLabelText("Flag note")).toHaveValue("Odd figure");
  });

  it("brings an archived question back instead of rejecting it again", async () => {
    actions.back.mockReset().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<Page rows={[{ ...rows[0], archived_at: "2027-01-01T00:00:00Z" }]} />);
    await user.click(await screen.findByRole("button", { name: "Bring back" }));
    // while it asks, a letter is no press on the question behind
    actions.reject.mockReset();
    await screen.findByRole("dialog", { name: "Bring this question back?" });
    fireEvent.keyDown(window, { key: "d" });
    expect(actions.reject).not.toHaveBeenCalled();
    await sayYes("Bring this question back?", "Bring it back");
    await waitFor(() => expect(actions.back).toHaveBeenCalled());
    expect(actions.back).toHaveBeenCalledWith({ id: "q-1" });
    expect(await screen.findByText("Back in the bank.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Reject" })).toBeNull();
  });
});
