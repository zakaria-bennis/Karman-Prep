// @vitest-environment jsdom
// What was typed in the studio and not sent is there again where it was typed, and a note is deleted only after a yes.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { until } from "@/test/until";
import type { StudioNote } from "@/lib/page-studio/types";

const m = vi.hoisted(() => ({ reply: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("../actions", () => ({ actionReply: m.reply }));
import DoneList from "./helper/DoneList";
import NoteComposer from "./NoteComposer";
import NotesPanel from "./NotesPanel";

beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
});
afterEach(cleanup);

const compose = (about: string, saved = true) => {
  cleanup();
  const onSave = vi.fn(async () => saved);
  render(
    <NoteComposer
      about={about}
      label="Heading"
      box={null}
      room={{ w: 800, h: 600 }}
      saving={false}
      onSave={onSave}
      onCancel={() => {}}
    />
  );
  return onSave;
};
const box = (name: string) => screen.getByLabelText<HTMLTextAreaElement>(name);
const type = (name: string, value: string) => fireEvent.change(box(name), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it("keeps a new note for its own part of the page until it is saved", async () => {
  compose("home:h1");
  type("Note", "Make this bigger");
  fireEvent.click(screen.getByRole("radio", { name: "Words" }));
  compose("home:p");
  expect(box("Note").value).toBe("");
  const failed = compose("home:h1", false);
  expect(box("Note").value).toBe("Make this bigger");
  press("Save note");
  await waitFor(() => expect(failed).toHaveBeenCalledWith("copy", "Make this bigger"));
  const saved = compose("home:h1");
  expect(box("Note").value).toBe("Make this bigger");
  press("Save note");
  await until(() => box("Note").value === "");
  expect(saved).toHaveBeenCalledTimes(1);
});

const note = (over: Partial<StudioNote>) =>
  ({
    id: "n1",
    pageKey: "home",
    kind: "comment",
    category: "visual",
    status: "question",
    body: "Bigger",
    elementLabel: "",
    messages: [],
    createdAt: "2026-12-01",
    ...over,
  }) as unknown as StudioNote;
const panel = (n: StudioNote) => {
  cleanup();
  const on = { onDelete: vi.fn(), onReply: vi.fn(async () => true) };
  render(
    <NotesPanel
      notes={[n]}
      currentPageId="home"
      activeId={null}
      busy={false}
      onFocus={() => {}}
      onStatus={() => {}}
      onSend={() => {}}
      onCopyBrief={() => {}}
      onCommentPage={() => {}}
      {...on}
    />
  );
  return on;
};

it("keeps an answer to Claude for its own note until it is sent", async () => {
  panel(note({}));
  type("Answer Claude", "The blue one");
  panel(note({ id: "n2" }));
  expect(box("Answer Claude").value).toBe("");
  const on = panel(note({}));
  expect(box("Answer Claude").value).toBe("The blue one");
  press("Answer");
  await until(() => box("Answer Claude").value === "");
  expect(on.onReply).toHaveBeenCalledTimes(1);
});

it("asks before a note is deleted, and not before one is dropped", () => {
  const on = panel(note({ status: "draft" }));
  press("Delete");
  expect(on.onDelete).not.toHaveBeenCalled();
  press("Keep it");
  expect(screen.queryByText(/gone for good/)).toBeNull();
  press("Delete");
  press("Delete it");
  expect(on.onDelete).toHaveBeenCalledTimes(1);
  const sent = panel(note({ status: "sent" }));
  press("Drop");
  expect(sent.onDelete).toHaveBeenCalledTimes(1);
});

it("keeps a helper's answer until it is sent", async () => {
  const draw = () => {
    cleanup();
    render(
      <DoneList
        {...({
          notes: [{ ...note({}), key: "k1", serverId: "s1", label: "Heading" }],
          waiting: new Set(),
          onShow: () => {},
          onTakeBack: () => {},
          onAnswered: () => {},
          onClose: () => {},
          say: () => {},
        } as unknown as Parameters<typeof DoneList>[0])}
      />
    );
  };
  draw();
  type("Your answer", "The left one");
  draw();
  expect(box("Your answer").value).toBe("The left one");
  m.reply.mockResolvedValue({ ok: true });
  press("Answer");
  await until(() => m.reply.mock.calls.length === 1 && box("Your answer").value === "");
});
