// @vitest-environment jsdom
// Where an open chat stands as messages come (wave 1, tutors): at the newest one it follows, and one who has
// scrolled up to read is left there.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/portal/sittings-actions", () => ({}));
import ChatThread from "./ChatThread";
import { withLocal } from "./chatCopies";
import type { Msg, Thread } from "./chatStore";

const said = (n: number, more: Partial<Msg> = {}): Msg => ({
  id: `line-${n}`,
  from: "priya",
  at: Date.UTC(2027, 0, 1, 12, n),
  text: `Line ${n}`,
  reactions: {},
  ...more,
});
const lines = (n: number) => Array.from({ length: n }, (_, i) => said(i));
const page = (msgs: Msg[]) => {
  const thread: Thread = {
    id: "class",
    kind: "class",
    name: "Class",
    loaded: true,
    unread: 0,
    msgs,
  };
  return (
    <ChatThread thread={thread} presence="online" paused={false} live ready peer="Classmate" />
  );
};
/** jsdom lays nothing out: 20 to a line, in a box of 200. */
let photos = 0;
const flow = () => screen.getByText("Line 0").closest("section")!.children[1] as HTMLElement;
beforeEach(() => {
  photos = 0;
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(function (this: Element) {
    return this.querySelectorAll("[class*=line]").length * 20 + photos;
  });
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(200);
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

it("a stopped message that is older than what was read is not put at the end of the chat", () => {
  const old = said(0, {
    id: "0b9f7a52-1111-4222-8333-444455556666",
    from: "me",
    state: "blocked",
  });
  const fresh = lines(3);
  expect(withLocal(fresh, [old, ...fresh])).toEqual(fresh);
});
