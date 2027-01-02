// @vitest-environment jsdom
// Where an open chat stands as messages come (wave 1, tutors): at the newest one it follows, and one who has
// scrolled up to read is left there.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/portal/sittings-actions", () => ({}));
import ChatThread from "./ChatThread";
import { withLocal } from "./chatCopies";
import { chat, type Msg, type Thread } from "./chatStore";

const said = (n: number, more: Partial<Msg> = {}): Msg => ({
  id: `line-${n}`,
  from: "priya",
  at: Date.UTC(2027, 0, 1, 12, n),
  text: `Line ${n}`,
  reactions: {},
  ...more,
});
const lines = (n: number) => Array.from({ length: n }, (_, i) => said(i));
const page = (msgs: Msg[], over: Partial<Thread> = {}) => {
  const thread: Thread = {
    id: "class",
    kind: "class",
    name: "Class",
    loaded: true,
    unread: 0,
    msgs,
    ...over,
  };
  return (
    <ChatThread thread={thread} presence="online" paused={false} live ready peer="Classmate" />
  );
};
/** jsdom lays nothing out: 20 to a line, in a box of 200. */
let photos = 0;
const flow = () => screen.getByRole("region", { name: "Class" }).children[1] as HTMLElement;
beforeEach(() => {
  photos = 0;
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(function (this: Element) {
    return this.querySelectorAll("[class*=line]").length * 20 + photos;
  });
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(200);
  // the small lines over the messages ("Loading") are 30 each
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const box = this.closest("section")?.children[1];
    const at = box ? [...box.children].indexOf(this.parentElement!) : -1;
    if (at < 0) return { top: 0 } as DOMRect;
    const notes = box!.querySelectorAll(":scope > p").length;
    return { top: notes * 30 + (at - notes) * 20 - box!.scrollTop } as DOMRect;
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("an open chat", () => {
  it("follows the newest message, and a photo that loads later", () => {
    const { rerender } = render(page([...lines(50), said(50, { photo: "/p.jpg" })]));
    const end = flow().scrollHeight;
    expect(flow().scrollTop).toBe(end);
    photos = 300;
    fireEvent.load(flow().querySelector("img")!);
    expect(flow().scrollTop).toBe(end + 300);
    rerender(page(lines(60)));
    expect(flow().scrollTop).toBe(flow().scrollHeight);
  });

  it("stays at the newest when the next photo takes its room before the last move is heard", () => {
    const pair = [said(50, { photo: "/a.jpg" }), said(51, { photo: "/b.jpg" })];
    render(page([...lines(50), ...pair]));
    const [a, b] = flow().querySelectorAll("img");
    // as a browser does, it stops at the last screenful
    let top = flow().scrollHeight - 200;
    Object.defineProperty(flow(), "scrollTop", {
      get: () => top,
      set: (to: number) => void (top = Math.min(to, flow().scrollHeight - 200)),
    });
    photos = 240;
    fireEvent.load(a!);
    photos = 480;
    fireEvent.scroll(flow());
    fireEvent.load(b!);
    expect(top).toBe(flow().scrollHeight - 200);
  });

  it("stays at the newest when its box shrinks, and when a reaction makes it longer", () => {
    let resized = () => {};
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(heard: () => void) {
          resized = heard;
        }
        observe() {}
        disconnect() {}
      }
    );
    const { rerender } = render(page(lines(50)));
    flow().scrollTop = 0; // not heard as a scroll: the browser's own doing
    resized();
    expect(flow().scrollTop).toBe(flow().scrollHeight);
    photos = 11;
    rerender(page([...lines(49), said(49, { reactions: { sam: "up" } })]));
    expect(flow().scrollTop).toBe(flow().scrollHeight);
  });

  it("opens at the newest when its messages come after it is drawn", () => {
    const { rerender } = render(page([]));
    rerender(page(lines(50)));
    expect(flow().scrollTop).toBe(flow().scrollHeight);
  });

  it("leaves one who has scrolled up to read where they are, until they write", () => {
    const { rerender } = render(page(lines(50)));
    flow().scrollTop = 100;
    fireEvent.scroll(flow());
    rerender(page(lines(51)));
    expect(flow().scrollTop).toBe(100);
    rerender(page([...lines(51), said(51, { from: "me", state: "sending" })]));
    expect(flow().scrollTop).toBe(flow().scrollHeight);
  });
});

describe("earlier messages", () => {
  /** The chat as line `from` to line 99. */
  const since = (from: number, over: Partial<Thread> = {}) =>
    page(lines(100).slice(from), { more: true, ...over });
  /** How far down its box a line stands. */
  const stands = (words: string) =>
    screen.getByText(words).closest("[data-msg]")!.getBoundingClientRect().top;
  const up = (to: number) => {
    flow().scrollTop = to;
    fireEvent.scroll(flow());
  };
  let answer: (ok: boolean) => void;
  beforeEach(() => {
    vi.spyOn(chat, "earlier").mockImplementation(() => new Promise((ok) => (answer = ok)));
  });
  afterEach(() => vi.useRealTimers());

  it("are read near the top, once at a time, and nothing being read moves as they come in", async () => {
    const { rerender } = render(since(50));
    expect(chat.earlier).not.toHaveBeenCalled();
    up(500);
    expect(chat.earlier).not.toHaveBeenCalled();
    up(100);
    expect(stands("Line 55")).toBe(0);
    up(flow().scrollTop - 10);
    expect(chat.earlier).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(stands("Line 55")).toBe(10);
    // they read on while it is on its way, and one more move is not yet heard of as the messages come
    up(flow().scrollTop - 20);
    const was = stands("Line 55");
    flow().scrollTop -= 5;
    rerender(since(20));
    expect(stands("Line 55")).toBe(was + 5);
    await act(async () => answer(true));
    expect(screen.queryByRole("status")).toBeNull();
    expect(stands("Line 55")).toBe(was + 5);
    expect(chat.earlier).toHaveBeenCalledTimes(1);
  });

  it("are read without a scroll while a chat is too short for one, until there are none", async () => {
    const { rerender } = render(since(95));
    expect(chat.earlier).toHaveBeenCalledTimes(1);
    rerender(since(94));
    await act(async () => answer(true));
    expect(chat.earlier).toHaveBeenCalledTimes(2);
    rerender(since(93, { more: false }));
    await act(async () => answer(true));
    expect(chat.earlier).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("status")).toBeNull();
    expect(flow().scrollTop).toBe(flow().scrollHeight);
  });

  it("are asked for again a little after a read that failed", async () => {
    vi.useFakeTimers();
    render(since(95));
    await act(async () => answer(false));
    await act(async () => void (await vi.advanceTimersByTimeAsync(4000)));
    expect(chat.earlier).toHaveBeenCalledTimes(1);
    await act(async () => void (await vi.advanceTimersByTimeAsync(1000)));
    expect(chat.earlier).toHaveBeenCalledTimes(2);
  });

  it("the word that a parent can read the chat stands over the very first message only", () => {
    const words = "Your parent can read this chat.";
    const { rerender } = render(since(50, { kind: "tutor" }));
    expect(screen.queryByText(words)).toBeNull();
    rerender(since(0, { kind: "tutor", more: false }));
    expect(screen.getByText(words)).toBeInTheDocument();
  });
});

it("a stopped message that is older than what was read is not put at the end of the chat", () => {
  const old = said(0, {
    id: "0b9f7a52-1111-4222-8333-444455556666",
    from: "me",
    state: "blocked",
  });
  const fresh = lines(3);
  expect(withLocal(fresh, [old, ...fresh])).toEqual(fresh);
});
