// @vitest-environment jsdom
// The keyboard keeps its place: what it was on can go away, or be off for a moment, and the focus is never lost.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Sheet } from "./Bits";
import { Said, say, useKeptFocus } from "./keptFocus";

let finish = () => {};
function Page() {
  useKeptFocus();
  const [rows, setRows] = useState(["one", "two"]);
  const [busy, setBusy] = useState(false);
  const [box, setBox] = useState(false);
  const [sure, setSure] = useState(false);
  return (
    <div className="kp-shell">
      <h1>Page</h1>
      <section>
        <h2>Rows</h2>
        {rows.map((r) => (
          <button key={r} onClick={() => setRows(rows.filter((x) => x !== r))}>
            Take {r} out
          </button>
        ))}
        {rows.includes("two") && <button onClick={() => setBox(true)}>Open</button>}
      </section>
      <section>
        <h2>Send</h2>
        <button
          disabled={busy}
          onClick={() => {
            setBusy(true);
            finish = () => setBusy(false);
          }}
        >
          Send it
        </button>
      </section>
      <Sheet open={box} title="Box" onClose={() => setBox(false)}>
        {sure ? (
          <button
            key="yes"
            onClick={() => {
              setRows(["one"]);
              setBox(false);
            }}
          >
            Yes
          </button>
        ) : (
          <button key="sure" onClick={() => setSure(true)}>
            Sure?
          </button>
        )}
      </Sheet>
      <Said />
    </div>
  );
}
const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => {
  button(name).focus();
  fireEvent.click(button(name), { detail: 0 });
};
const heading = (name: string) => screen.getByRole("heading", { name });

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(async () => {
  cleanup();
  await new Promise((r) => setTimeout(r, 30));
  vi.unstubAllGlobals();
});

it("goes to the heading of the piece it was in when its button goes away", async () => {
  render(<Page />);
  press("Take one out");
  await waitFor(() => expect(heading("Rows")).toHaveFocus());
});

it("comes back to a button that was off while it worked", async () => {
  render(<Page />);
  press("Send it");
  await waitFor(() => expect(button("Send it")).toBeDisabled());
  act(() => button("Send it").blur()); // as a browser does to one that is off
  act(() => finish());
  await waitFor(() => expect(button("Send it")).toHaveFocus());
});

it("stays in a box that goes on to its next step, and goes back to the page's piece when it closes", async () => {
  render(<Page />);
  press("Open");
  await waitFor(() => expect(button("Sure?")).toHaveFocus());
  press("Sure?");
  await waitFor(() => expect(heading("Box")).toHaveFocus());
  press("Yes");
  await waitFor(() => expect(heading("Rows")).toHaveFocus(), { timeout: 3000 });
});

it("leaves the page alone after a press on nothing", async () => {
  render(<Page />);
  button("Take one out").focus();
  fireEvent.pointerDown(heading("Page"));
  button("Take one out").blur();
  fireEvent.click(button("Take one out"));
  await new Promise((r) => setTimeout(r, 20));
  expect(document.body).toHaveFocus();
});

it("says what happened, and the same words again", () => {
  render(<Page />);
  const line = () => screen.getByRole("status").firstElementChild!;
  act(() => say("Attendance saved."));
  const first = line();
  expect(first).toHaveTextContent("Attendance saved.");
  act(() => say("Attendance saved."));
  expect(line()).not.toBe(first);
});

it("a box on its way out takes no press: the menu under it can be used at once", async () => {
  // with motion: without it the box is gone at once
  const moves = { matches: false, addEventListener: () => {}, removeEventListener: () => {} };
  vi.stubGlobal("matchMedia", () => moves);
  const shell = (open: boolean) => (
    <Sheet open={open} title="Leaving" onClose={() => {}}>
      <button>Inside</button>
    </Sheet>
  );
  const { rerender } = render(shell(true));
  const box = screen.getByRole("dialog", { name: "Leaving" });
  const veil = box.parentElement!.previousElementSibling as HTMLElement;
  expect(veil.style.pointerEvents).not.toBe("none");
  rerender(shell(false));
  // at once: a busy computer draws the next frame long after the next press
  expect(veil.style.pointerEvents).toBe("none");
  expect(box.style.pointerEvents).toBe("none");
});

/** A list under a field, which closes as the keyboard leaves it. */
function Listed() {
  useKeptFocus();
  const [shows, setShows] = useState(true);
  return (
    <div className="kp-shell">
      <section>
        <h2>Next lesson</h2>
        <div onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setShows(false)}>
          <input aria-label="Add a skill" />
          {shows && <button>The last one found</button>}
        </div>
        <button>After it</button>
      </section>
    </div>
  );
}

it("goes on to the next control when the list it was in closes on the way", async () => {
  render(<Listed />);
  const last = button("The last one found");
  last.focus();
  // as a browser does it: the list hears that the focus leaves and is gone before the next one has it
  fireEvent.focusOut(last, { relatedTarget: button("After it") });
  for (let i = 0; i < 5; i++) await Promise.resolve();
  expect(last).not.toBeInTheDocument();
  expect(heading("Next lesson")).not.toHaveFocus();
  act(() => button("After it").focus());
  await new Promise((r) => setTimeout(r, 20));
  expect(button("After it")).toHaveFocus();
});

it("is not lost when what it was going to goes away as well", async () => {
  render(<Listed />);
  const last = button("The last one found");
  last.focus();
  fireEvent.focusOut(last, { relatedTarget: button("After it") });
  await waitFor(() => expect(heading("Next lesson")).toHaveFocus());
});

it("starts on a box's name while the box has nothing else yet, and stays inside", async () => {
  render(
    <Sheet open title="Attendance" onClose={() => {}}>
      <p role="status">Opening</p>
    </Sheet>
  );
  await waitFor(() => expect(heading("Attendance")).toHaveFocus());
  fireEvent.keyDown(heading("Attendance"), { key: "Tab", shiftKey: true });
  expect(button("Close")).toHaveFocus();
});
