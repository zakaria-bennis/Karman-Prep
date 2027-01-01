// @vitest-environment jsdom
// A lesson's typed text and a typed new question are never lost without a word: another part of the lesson, a link and
// the form's own Cancel ask first.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/app/admin/actions", () => ({
  actionSaveTextbook: m.save,
  actionAddQuestion: vi.fn(),
}));
vi.mock("@/components/learn/TextbookContent", () => ({ default: () => null }));
vi.mock("./VideoUploader", () => ({ default: () => null }));
vi.mock("./BulkImportPanel", () => ({ default: () => null }));
import { sayYes } from "@/app/admin/_portal/__tests__/say-yes";
import NodeTabs from "./NodeTabs";

const ASK = "Throw away what you typed?";
const open = (tab: "textbook" | "questions") =>
  render(
    <div data-admin-root="">
      <NodeTabs
        nodeId="n1"
        subject={"math" as never}
        topicCluster="t"
        initialTab={tab}
        initialQuestions={[]}
        initialTextbook="old"
        initialVideoUrl={null}
        initialVideoStoragePath={null}
        initialVideoDuration={null}
      />
    </div>
  );
const button = (name: string | RegExp) => screen.getByRole("button", { name });
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.save.mockReset().mockResolvedValue({ ok: true });
});
afterEach(cleanup);

it("asks before another part takes the lesson's typed text, and keeps it on a no", async () => {
  open("textbook");
  const text = () => screen.getByRole("textbox", { name: "Textbook text" });
  fireEvent.change(text(), { target: { value: "new words" } });
  fireEvent.click(button("Video"));
  expect(await screen.findByRole("dialog", { name: ASK })).toBeTruthy();
  expect(text()).toHaveValue("new words");
  await sayYes(ASK, "Throw it away");
  await waitFor(() => expect(screen.queryByRole("textbox", { name: "Textbook text" })).toBeNull());
});

it("asks nothing once the text is saved", async () => {
  open("textbook");
  fireEvent.change(screen.getByRole("textbox", { name: "Textbook text" }), {
    target: { value: "new words" },
  });
  fireEvent.click(button("Save"));
  await waitFor(() => expect(button("Saved")).toBeDisabled());
  fireEvent.click(button("Video"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(button("Video")).toHaveAttribute("aria-current", "page");
});

it("keeps the text, and says why, when another window saved this lesson first", async () => {
  open("textbook");
  const text = screen.getByRole("textbox", { name: "Textbook text" });
  m.save.mockResolvedValueOnce({ ok: false, error: "This changed in another window." });
  fireEvent.change(text, { target: { value: "new words" } });
  fireEvent.click(button("Save"));
  expect(await screen.findByRole("alert")).toHaveTextContent("This changed in another window.");
  expect(m.save).toHaveBeenLastCalledWith("n1", "new words", "old");
  expect(text).toHaveValue("new words");
  await waitFor(() => expect(button("Save")).toBeEnabled());
});

it("words typed while a save is on its way are still to be saved, from the saved ones", async () => {
  open("textbook");
  const text = screen.getByRole("textbox", { name: "Textbook text" });
  let arrive = (_: { ok: true }) => {};
  m.save.mockReturnValueOnce(new Promise((done) => (arrive = done)));
  fireEvent.change(text, { target: { value: "one" } });
  fireEvent.click(button("Save"));
  fireEvent.change(text, { target: { value: "one two" } });
  arrive({ ok: true });
  await waitFor(() => expect(button("Save")).toBeEnabled());
  fireEvent.click(button("Save"));
  await waitFor(() => expect(m.save).toHaveBeenLastCalledWith("n1", "one two", "one"));
});

it("asks before Cancel takes a typed question, and not for an empty form", async () => {
  open("questions");
  fireEvent.click(button("New question"));
  fireEvent.click(screen.getAllByRole("button", { name: "Cancel" })[0]);
  expect(screen.queryByRole("heading", { name: "New question" })).toBeNull();
  fireEvent.click(button("New question"));
  const words = screen.getByPlaceholderText(/Solve for x/);
  fireEvent.change(words, { target: { value: "What is 2?" } });
  fireEvent.click(screen.getAllByRole("button", { name: "Cancel" })[0]);
  expect(await screen.findByRole("dialog", { name: ASK })).toBeTruthy();
  expect(words).toHaveValue("What is 2?");
});
