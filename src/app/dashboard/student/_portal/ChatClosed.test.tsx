// @vitest-environment jsdom
// Chat after a refund: one line with the support email, on a page opened from an old link and on one that was
// open already, for the student and for the tutor. The words are the server's own (lib/chat/refunded.ts).
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { CHAT_CLOSED } from "@/lib/chat/shared";
import { CONTACT } from "@/lib/marketing/offer";
import { DANGER_STOPPED } from "@/lib/moderation/danger";
import Chat from "./Chat";
import { chat } from "./chatStore";

vi.mock("./play/useClerkWho", () => ({ useClerkWho: () => ({ ready: true, who: "user_maya" }) }));
vi.mock("./portalData", () => ({ usePortalData: () => ({}) }));

const server = {
  me: {} as Record<string, unknown>,
  refunded: false,
  error: CHAT_CLOSED,
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
});
beforeEach(() => {
  vi.useFakeTimers();
  chat.empty();
  server.refunded = false;
  server.error = CHAT_CLOSED;
  server.me = { selfUuid: "maya", classes: [], tutor: { clerkId: "user_t", name: "Dana" } };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/chat/me") return reply(server.me);
      if (url === "/api/chat/dm/threads") return reply({ threads: [] });
      if (url.startsWith("/api/chat/dm") && server.refunded)
        return reply({ closed: true, error: server.error }, 403);
      if (url.startsWith("/api/chat/dm?"))
        return reply({
          messages: [
            {
              id: "1",
              sender_id: "t",
              content: "See you Tuesday",
              media_urls: [],
              moderation_status: "approved",
              created_at: "2026-12-20T10:00:00Z",
              parent_message_id: null,
            },
          ],
        });
      return reply({});
    })
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const email = () => screen.getByRole("link", { name: CONTACT.support });

it("opened from an old link, says the chat is closed and who to email", async () => {
  server.me = { selfUuid: "maya", classes: [], tutor: null, tutorClosed: true };
  render(<Chat rail alone={false} onTrail={() => {}} />);
  await wait(10);
  expect(email()).toHaveAttribute("href", `mailto:${CONTACT.support}`);
  expect(email().parentElement).toHaveTextContent(CHAT_CLOSED);
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.queryByText("No chats yet")).toBeNull();
});

it.each([true, false])("a page already open closes on its next read (alone: %s)", async (alone) => {
  render(<Chat rail alone={alone} onTrail={() => {}} />);
  await wait(6000);
  expect(screen.getAllByText("See you Tuesday").length).toBeGreaterThan(0);
  expect(screen.getByRole("textbox", { name: "Message" })).toBeInTheDocument();
  server.refunded = true;
  await wait(6000);
  expect(screen.queryAllByText("See you Tuesday")).toEqual([]);
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(email()).toBeInTheDocument();
  // and stays so
  await wait(70_000);
  expect(email()).toBeInTheDocument();
});

it("keeps the words that say where to get help", async () => {
  render(<Chat rail alone onTrail={() => {}} />);
  await wait(6000);
  server.refunded = true;
  server.error = DANGER_STOPPED;
  const box = screen.getByRole("textbox", { name: "Message" });
  fireEvent.change(box, { target: { value: "words" } });
  fireEvent.keyDown(box, { key: "Enter" });
  await wait(12_000);
  expect(screen.getByText(DANGER_STOPPED)).toBeInTheDocument();
  expect(email()).toBeInTheDocument();
  expect(screen.queryByText("See you Tuesday")).toBeNull();
});

it("the tutor, writing to that student, reads the same line", async () => {
  server.me = { selfUuid: "t", classes: [], staff: true, tutor: null };
  server.refunded = true;
  render(
    <Chat
      rail
      alone={false}
      onTrail={() => {}}
      openWith={{ id: "user_maya", name: "Maya" }}
      peer="Student"
    />
  );
  await wait(12_000);
  expect(email()).toBeInTheDocument();
  expect(screen.queryByRole("textbox")).toBeNull();
});
