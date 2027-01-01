// @vitest-environment jsdom
// The studio on a keyboard: words in the preview can be reached and picked, and a panel takes the keyboard, closes on
// Escape and gives it back.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("../helper-actions", () => ({
  actionListHelpers: async () => ({ ok: true, helpers: [] }),
  actionInviteHelper: vi.fn(),
  actionRemoveHelper: vi.fn(),
}));
vi.mock("../live-words-actions", () => ({ undoWords: vi.fn(), setWhoCanPutLive: vi.fn() }));
import type { Mode } from "./devices";
import MorePanel from "./helper/MorePanel";
import { useFrameBridge } from "./useFrameBridge";

const on = { pick: vi.fn(), edit: vi.fn() };
const none: [] = []; // the same list each time, as the studio keeps it
const held: { current: HTMLIFrameElement | null } = { current: null };
function Preview({ mode }: { mode: Mode }) {
  const bridge = useFrameBridge({
    frame: held as React.RefObject<HTMLIFrameElement>,
    mode,
    scale: 1,
    notes: none,
    showEdits: true,
    onUrl: () => {},
    onPick: on.pick,
    onEdit: on.edit,
    onMiss: () => {},
  });
  return (
    <>
      <button onClick={() => bridge.step(1)}>down</button>
      <iframe title="page" />
    </>
  );
}
const page = () => screen.getByTitle<HTMLIFrameElement>("page").contentDocument!;
const key = (k: string) =>
  act(() => void fireEvent.keyDown(page().activeElement ?? page().body, { key: k }));
/** Draws the page in the frame, as an address of the site would. */
const open = (mode: Mode) => {
  render(<Preview mode={mode} />);
  const f = screen.getByTitle<HTMLIFrameElement>("page");
  const w = f.contentWindow!;
  page().body.innerHTML =
    '<h1>Big words</h1><a href="#x">A link</a><p>Small <b>bold</b> words</p><script>x</script>';
  const rect = () => ({ width: 90, height: 20, left: 0, top: 10 }) as DOMRect;
  for (const el of page().querySelectorAll("*")) el.getBoundingClientRect = rect;
  Object.defineProperty(w.document, "readyState", { value: "complete" });
  // jsdom's frame stays on about:blank, which the bridge takes for a page still loading, so it is handed one that
  // says it has loaded
  held.current = {
    contentDocument: w.document,
    contentWindow: { location: { href: "http://x/", pathname: "/", search: "" } },
    focus: () => f.focus(),
    blur: () => f.blur(),
  } as unknown as HTMLIFrameElement;
  act(() => void vi.advanceTimersByTime(300));
};
beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  held.current = null;
  vi.useRealTimers();
});

it("goes from words to words with the arrows, and Enter leaves a note on them", () => {
  open("comment");
  fireEvent.click(screen.getByText("down"));
  expect(page().activeElement?.tagName).toBe("H1");
  key("ArrowDown");
  expect(page().activeElement?.tagName).toBe("A");
  key("ArrowDown");
  expect(page().activeElement?.tagName).toBe("P");
  key("ArrowDown"); // the last ones
  expect(page().activeElement?.tagName).toBe("P");
  key("Enter");
  expect(on.pick).toHaveBeenCalledTimes(1);
  expect(on.pick.mock.calls[0][0]).toMatchObject({
    label: 'paragraph "Small bold words"',
    html: "<p>Small <b>bold</b> words</p>", // nothing of the studio's in it
  });
  key("ArrowUp");
  key("ArrowUp");
  expect(page().activeElement?.tagName).toBe("H1");
});

it("changes a headline without a mouse", () => {
  open("edit");
  fireEvent.click(screen.getByText("down"));
  key("Enter");
  const h1 = page().querySelector("h1")!;
  expect(h1.getAttribute("contenteditable")).toBe("true");
  h1.textContent = "New words";
  act(() => void fireEvent.keyDown(h1, { key: "Enter" }));
  expect(on.edit.mock.calls[0][0]).toMatchObject({ oldText: "Big words", newText: "New words" });
});

it("leaves the page's own keys alone while looking, and sends Escape to the studio otherwise", () => {
  const heard = vi.fn();
  window.addEventListener("keydown", heard);
  open("browse");
  key("ArrowDown");
  expect(page().activeElement?.tagName).toBe("BODY");
  cleanup();
  held.current = null;
  open("comment");
  key("Escape");
  expect(heard).toHaveBeenCalledTimes(1);
  window.removeEventListener("keydown", heard);
});

function More() {
  const [shown, setShown] = useState(false);
  return (
    <>
      <button onClick={() => setShown(true)}>open</button>
      {shown && (
        <MorePanel
          admin
          viewport="laptop"
          onViewport={() => {}}
          accounts={[]}
          viewing={null}
          onViewAs={() => {}}
          dark
          onDark={() => {}}
          mark={undefined}
          onMark={null}
          whoCanPutLive={null}
          onWelcome={() => {}}
          onClose={() => setShown(false)}
          say={() => {}}
        />
      )}
    </>
  );
}

it("moves the keyboard into More, closes it on Escape, and gives the keyboard back", async () => {
  await act(async () => void render(<More />));
  const opener = screen.getByText("open");
  opener.focus();
  await act(async () => void fireEvent.click(opener));
  const panel = screen.getByRole("region", { name: "More" });
  expect(document.activeElement).toBe(panel);
  const name = screen.getByLabelText("Their first name");
  name.focus();
  fireEvent.keyDown(name, { key: "Escape" });
  expect(screen.queryByRole("region", { name: "More" })).toBeNull();
  expect(document.activeElement).toBe(opener);
});

it("keeps what is in a panel as wide as the panel", () => {
  const css = readFileSync("src/app/studio/_ui/helper/helper.module.css", "utf8");
  for (const name of ["panel", "group", "helperCard"])
    expect(css).toMatch(
      new RegExp(`\\n\\.${name} \\{[^}]*grid-template-columns: minmax\\(0, 1fr\\)`)
    );
});
