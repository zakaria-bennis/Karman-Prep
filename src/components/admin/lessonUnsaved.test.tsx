// @vitest-environment jsdom
// A lesson's typed text and a typed new question are never lost without a word: another part of the lesson, a link and
// the form's own Cancel ask first.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/app/admin/actions", () => ({
  actionSaveTextbook: vi.fn(async () => undefined),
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
beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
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
