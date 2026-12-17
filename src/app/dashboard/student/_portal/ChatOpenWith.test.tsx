// @vitest-environment jsdom
// Chat opened on one person's chat (the tutor portal's Message on a student's page): once the live
// chats are in, the existing chat with that person opens, or a new one is begun for a student the
// tutor has not written to yet. Without openWith nothing changes.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { chat } from "./chatStore";
import Chat from "./Chat";

vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ isLoaded: true, userId: "tutor_clerk" }) }));
vi.mock("./chatLive", () => ({ connectLive: async () => () => {} }));
vi.mock("./portalData", () => ({ usePortalData: () => ({}) }));
vi.mock("./ChatThread", () => ({
  default: ({ thread }: { thread: { name: string } }) => <p>Open: {thread.name}</p>,
  Face: () => null,
  Here: () => null,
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
});
