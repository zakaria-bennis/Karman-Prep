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
    render(<Chat rail alone={false} onTrail={() => {}} openWith="student_clerk" />);
    await waitFor(() => expect(open).toHaveBeenCalledWith("student_clerk"));
    expect(await screen.findByText(/^Open:/)).toBeInTheDocument();
  });

  it("opens the chat that already exists instead of beginning a second", async () => {
    const id = chat.open("student_clerk");
    const open = vi.spyOn(chat, "open");
    render(<Chat rail alone={false} onTrail={() => {}} openWith="student_clerk" />);
    await waitFor(() => expect(open).toHaveReturnedWith(id));
  });

  it("opens no chat of its own without openWith", async () => {
    const open = vi.spyOn(chat, "open");
    render(<Chat rail alone={false} onTrail={() => {}} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(open).not.toHaveBeenCalled();
  });
});
