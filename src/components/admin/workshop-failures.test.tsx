// @vitest-environment jsdom
// The curriculum workshop's failures say so with the admin portal's failure line, never a raw
// alert(). Every action here is a mock that fails: nothing reaches a database, no question is touched.
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const a = vi.hoisted(() => ({
  actionSaveTextbook: vi.fn(),
  actionSaveVideoURL: vi.fn(),
  actionUploadVideo: vi.fn(),
  actionDeleteVideo: vi.fn(),
  actionDeleteQuestion: vi.fn(),
  actionReorderQuestions: vi.fn(),
}));
vi.mock("@/app/admin/actions", () => a);
vi.mock("@/components/learn/TextbookContent", () => ({ default: () => null }));
vi.mock("./question-editor/TabsView", () => ({ TabsView: () => null }));
vi.mock("./question-editor/QuestionCard", () => ({ QuestionCard: () => null }));
vi.mock("./question-editor/AddQuestionForm", () => ({
  // a question saved whose image did not go through
  AddQuestionForm: (p: { onAdded: (q: unknown, imageFailed?: boolean) => void }) => (
    <button onClick={() => p.onAdded({ id: "q9", difficulty: "foundational" }, true)}>
      add with a failed image
    </button>
  ),
}));

import TextbookEditor from "./TextbookEditor";
import { sayYes } from "@/app/admin/_portal/__tests__/say-yes";
import VideoUploader from "./VideoUploader";
import QuestionEditor from "./QuestionEditor";

const LINE = "That did not go through. Try again.";

beforeEach(() => {
  for (const f of Object.values(a)) f.mockReset().mockRejectedValue(new Error("db down"));
  vi.spyOn(window, "alert").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("workshop failures", () => {
  it("a failed textbook save says so, with no raw alert", async () => {
    render(<TextbookEditor nodeId="n1" initial="Old" />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "New" } });
    fireEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(LINE);
    expect(window.alert).not.toHaveBeenCalled();
  });

  it("a failed video link save says so, with no raw alert", async () => {
    render(
      <VideoUploader
        nodeId="n1"
        initialVideoUrl={null}
        initialStoragePath={null}
        initialDurationSeconds={null}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Save URL" }));
    expect(await screen.findByText(LINE)).toBeInTheDocument();
    expect(window.alert).not.toHaveBeenCalled();
  });

  it("a video goes only once he says yes, and a failure says so", async () => {
    render(
      <VideoUploader
        nodeId="n1"
        initialVideoUrl="https://video.test/one"
        initialStoragePath={null}
        initialDurationSeconds={null}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /remove/i }));
    expect(a.actionDeleteVideo).not.toHaveBeenCalled();
    await sayYes("Remove this video?", "Remove it");
    expect(await screen.findByText(LINE)).toBeInTheDocument();
    expect(a.actionDeleteVideo).toHaveBeenCalledTimes(1);
  });

  it("a question saved without its image says so", async () => {
    render(
      <QuestionEditor
        nodeId="n1"
        subject={"math" as never}
        topicCluster="t"
        initialQuestions={[]}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /new question/i }));
    fireEvent.click(screen.getByText("add with a failed image"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The question was saved, but its image did not go through. Attach it from the question."
    );
  });
});
