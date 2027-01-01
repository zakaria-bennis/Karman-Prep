// @vitest-environment jsdom
// A chat by the keyboard: its messages are one Tab stop, and focus is never lost (useChatKeys.ts, Chat.tsx).
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/portal/sittings-actions", () => ({}));
vi.mock("./play/useClerkWho", () => ({ useClerkWho: () => ({ ready: true, who: "user_maya" }) }));
vi.mock("./portalData", () => ({ usePortalData: () => ({}) }));
vi.mock("./chatLive", () => ({ connectLive: vi.fn(async () => () => {}) }));
import Chat from "./Chat";
import ChatThread from "./ChatThread";
import { chat, store, type Thread } from "./chatStore";

const thread = (n: number): Thread => ({
  id: "class",
  kind: "class",
  name: "Class",
  loaded: true,
  unread: 0,
  msgs: Array.from({ length: n }, (_, i) => ({
    id: `line-${i}`,
    from: "priya",
    at: Date.UTC(2027, 0, 1, 12, i),
    text: `Line ${i}`,
    reactions: {},
  })),
});
const page = (n: number) => (
  <ChatThread thread={thread(n)} presence="online" paused={false} live ready peer="Classmate" />
);
const message = (n: number) => screen.getByRole("button", { name: new RegExp(`: Line ${n}$`) });
const box = () => screen.getByRole("textbox", { name: "Message" });
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
const button = (name: string) => screen.getByRole("button", { name });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the messages of a chat", () => {
  const stops = () =>
    screen.getAllByRole("button", { name: /: Line \d+$/ }).filter((b) => b.tabIndex === 0);

  it("are one Tab stop, and the arrows, Home and End go between them", () => {
    const { rerender } = render(page(30));
    expect(stops()).toEqual([message(29)]);
    act(() => message(29).focus());
    press("ArrowUp");
    expect(message(28)).toHaveFocus();
    press("Home");
    expect(message(0)).toHaveFocus();
    press("ArrowUp");
    expect(message(0)).toHaveFocus();
    press("ArrowDown");
    expect(stops()).toEqual([message(1)]);
    // a new message leaves them where they stand
    rerender(page(31));
    expect(stops()).toEqual([message(1)]);
    press("End");
    expect(message(30)).toHaveFocus();
  });

  it("Escape closes the reactions, and the focus is back on the message", () => {
    render(page(3));
    act(() => message(1).focus());
    fireEvent.click(message(1));
    act(() => button("Wow").focus());
    press("Escape");
    expect(screen.queryByRole("group", { name: "React or reply" })).toBeNull();
    expect(message(1)).toHaveFocus();
  });

  it("a reaction is said, and the focus is back on the message", () => {
    const react = vi.spyOn(chat, "react").mockImplementation(() => {});
    render(page(3));
    fireEvent.click(message(1));
    act(() => button("Thumbs up").focus());
    fireEvent.click(button("Thumbs up"));
    expect(react).toHaveBeenCalledWith("class", "line-1", "up");
    expect(message(1)).toHaveFocus();
    expect(screen.getByText("Thumbs up added")).toHaveAttribute("aria-live", "polite");
  });

  it("More reactions goes on to the first of them, under a message with no room over it", () => {
    render(page(3));
    fireEvent.click(message(1));
    const bar = screen.getByRole("group", { name: "React or reply" });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(190);
    fireEvent.click(button("More reactions"));
    expect(button("Yes")).toHaveFocus();
    expect(bar).toHaveAttribute("data-under");
  });

  it("Reply goes on to the box", () => {
    render(page(3));
    fireEvent.click(message(1));
    fireEvent.click(button("Reply"));
    expect(box()).toHaveFocus();
  });
});

describe("a chat opened from the list", () => {
  const open = async (fine: boolean) => {
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: fine && q.includes("hover: hover"),
      addEventListener() {},
      removeEventListener() {},
    }));
    render(<Chat rail={false} alone={false} onTrail={() => {}} />);
    await act(async () => store.set({ live: true, threads: [thread(3)] }));
    fireEvent.click(screen.getByRole("button", { name: /^Class/ }));
  };
  beforeEach(() => {
    chat.empty();
    // the chat the last one left open is a step in the browser's history
    window.history.replaceState(null, "");
  });

  it("has the focus in its box on a computer", async () => {
    await open(true);
    expect(box()).toHaveFocus();
  });
  it("has it on the chat itself on a touch screen, where the box would bring the keyboard up", async () => {
    await open(false);
    expect(screen.getByRole("region", { name: "Class" })).toHaveFocus();
  });
});
