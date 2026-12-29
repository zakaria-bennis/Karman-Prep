// @vitest-environment jsdom
// Chat opened on one person's chat (the tutor portal's Message on a student's page): once the live
// chats are in, the existing chat with that person opens, or a new one is begun for a student the
// tutor has not written to yet. Without openWith nothing changes.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { chat, store, type Thread } from "./chatStore";
import Chat from "./Chat";

vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ isLoaded: true, userId: "tutor_clerk" }) }));
vi.mock("./chatLive", () => ({ connectLive: async () => () => {} }));
vi.mock("./portalData", () => ({ usePortalData: () => ({}) }));
vi.mock("./ChatThread", () => ({
  default: ({ thread }: { thread: { name: string } }) => <p>Open: {thread.name}</p>,
  Face: () => null,
  Here: () => null,
  TutorTag: () => null,
  gist: () => "",
}));

beforeEach(() => {
  chat.empty();
  vi.spyOn(chat, "account").mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Chat opened on one person's chat", () => {
  it("begins a chat with a student the tutor has not written to yet, and opens it", async () => {
    const open = vi.spyOn(chat, "open");
    render(
      <Chat
        rail
        alone={false}
        onTrail={() => {}}
        openWith={{ id: "student_clerk", name: "Maya Chen" }}
      />
    );
    await waitFor(() => expect(open).toHaveBeenCalledWith("student_clerk"));
    // a chat begun for someone Chat has not met is titled with the roster's name, never the id
    expect(await screen.findByText("Open: Maya Chen")).toBeInTheDocument();
  });

  it("opens another student's chat when Message is pressed again while Chat stays open", async () => {
    const open = vi.spyOn(chat, "open");
    const { rerender } = render(
      <Chat rail alone={false} onTrail={() => {}} openWith={{ id: "a_clerk", name: "Ana Diaz" }} />
    );
    await waitFor(() => expect(open).toHaveBeenCalledWith("a_clerk"));
    rerender(
      <Chat rail alone={false} onTrail={() => {}} openWith={{ id: "b_clerk", name: "Ben Ito" }} />
    );
    await waitFor(() => expect(open).toHaveBeenCalledWith("b_clerk"));
    expect(await screen.findByText("Open: Ben Ito")).toBeInTheDocument();
  });

  it("opens the chat that already exists instead of beginning a second", async () => {
    const id = chat.open("student_clerk");
    const open = vi.spyOn(chat, "open");
    render(
      <Chat
        rail
        alone={false}
        onTrail={() => {}}
        openWith={{ id: "student_clerk", name: "Maya Chen" }}
      />
    );
    await waitFor(() => expect(open).toHaveReturnedWith(id));
  });

  it("opens no chat of its own without openWith", async () => {
    const open = vi.spyOn(chat, "open");
    render(<Chat rail alone={false} onTrail={() => {}} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(open).not.toHaveBeenCalled();
  });

  const thread = (id: string, kind: Thread["kind"], name: string): Thread => ({
    id,
    kind,
    name,
    unread: 0,
    msgs: [],
  });
  const list = (...threads: Thread[]) => act(() => store.set({ threads }));
  const tutorChat = (rail: boolean) =>
    render(<Chat rail={rail} alone={false} onTrail={() => {}} />);

  it("on a computer a tutor of several classes starts on the first class's chat", async () => {
    list(
      thread("news-c1", "news", "Announcements, A"),
      thread("class-c1", "class", "Class A"),
      thread("class-c2", "class", "Class B")
    );
    tutorChat(true);
    expect(await screen.findByText("Open: Class A")).toBeInTheDocument();
  });

  it("with only Private students the first chat opens, and stays when another comes to the top", async () => {
    const ana = thread("dm-a", "dm", "Ana");
    const ben = thread("dm-b", "dm", "Ben");
    list(ana, ben);
    tutorChat(true);
    expect(await screen.findByText("Open: Ana")).toBeInTheDocument();
    list(ben, ana);
    expect(screen.getByText("Open: Ana")).toBeInTheDocument();
  });

  // The tutor's Chat is drawn once with the design page's sample chats, before it empties them
  it("a sample chat drawn before the real ones came does not leave the right side empty", async () => {
    list(thread("class", "class", "Sample class"));
    tutorChat(true);
    expect(await screen.findByText("Open: Sample class")).toBeInTheDocument();
    list();
    list(thread("dm-a", "dm", "Ana"));
    expect(await screen.findByText("Open: Ana")).toBeInTheDocument();
  });

  it("on a phone nothing opens by itself", async () => {
    list(thread("class-c1", "class", "Class A"));
    tutorChat(false);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText("Open: Class A")).toBeNull();
  });
});
