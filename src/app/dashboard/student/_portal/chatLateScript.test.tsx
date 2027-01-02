// @vitest-environment jsdom
// The sign-in script comes after Chat has stopped waiting for it: the chats and words already there are the same
// person's, and stay.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import Chat from "./Chat";
import { store, type Thread } from "./chatStore";

const signed = vi.hoisted(() => ({ who: undefined as string | undefined }));
vi.mock("@/lib/portal/sittings-actions", () => ({}));
vi.mock("./play/useClerkWho", () => ({ useClerkWho: () => ({ ready: true, who: signed.who }) }));
vi.mock("./portalData", () => ({ usePortalData: () => ({ viewer: "user_maya" }) }));
vi.mock("./chatLive", () => ({ connectLive: vi.fn(async () => () => {}) }));

it("keeps the chats and the words begun", async () => {
  const page = () => <Chat rail alone={false} onTrail={() => {}} />;
  const { rerender } = render(page());
  const leo: Thread = {
    id: "dm-leo",
    kind: "dm",
    name: "Leo",
    with: "leo",
    peerId: "leo",
    loaded: true,
    unread: 0,
    msgs: [],
  };
  await act(async () => store.set({ ...store.get(), live: true, threads: [leo] }));
  await act(async () => screen.getByRole("button", { name: /Leo/ }).click());
  const box = () => screen.getByRole("textbox", { name: "Message" });
  fireEvent.change(box(), { target: { value: "Half a" } });
  signed.who = "user_maya";
  await act(async () => rerender(page()));
  expect(box()).toHaveValue("Half a");
  expect(JSON.parse(sessionStorage.getItem("kp-chat-unsent")!).typed).toEqual({ leo: "Half a" });
});
