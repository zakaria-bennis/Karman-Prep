// @vitest-environment jsdom
// A message that is not sent is said at once to one who can't see it, and the ones refused before are not.
import { act, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import ChatThread from "./ChatThread";
import type { Msg, Thread } from "./chatStore";
vi.mock("@/lib/portal/sittings-actions", () => ({}));

const NOT_SENT = "This message breaches Karman's terms of use and was not sent.";
const msg = (id: string, state: Msg["state"]): Msg => ({
  id,
  from: "me",
  at: Date.now(),
  text: `Text ${id}`,
  reactions: {},
  state,
  note: state === "blocked" ? NOT_SENT : undefined,
});
const page = (...msgs: Msg[]) => {
  const thread: Thread = {
    ...{ id: "dm-a", kind: "dm", name: "Ana", with: "a", peerId: "a" },
    ...{ loaded: true, unread: 0, msgs },
  };
  return <ChatThread thread={thread} presence="online" paused={false} live ready peer="Student" />;
};
const said = () => screen.queryAllByRole("alert").map((a) => a.textContent);

it("is an alert each time a message is refused", async () => {
  const { rerender } = render(page(msg("1", "blocked")));
  const then = async (...msgs: Msg[]) => act(async () => rerender(page(...msgs)));
  expect(said()).toEqual([]);
  await then(msg("1", "blocked"), msg("2", "sending"));
  expect(said()).toEqual([]);
  await then(msg("1", "blocked"), msg("2", "blocked"));
  expect(said()).toEqual([NOT_SENT]);
  // sent again and refused again, the words come anew and are heard again
  await then(msg("1", "blocked"), msg("2", "sending"));
  expect(said()).toEqual([]);
  await then(msg("1", "blocked"), msg("2", "blocked"));
  expect(said()).toEqual([NOT_SENT]);
});
