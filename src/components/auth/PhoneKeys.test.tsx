// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PhoneKeys } from "./PhoneKeys";
import { toView } from "./watch-keys";

const view = Object.assign(new EventTarget(), {
  height: 540,
  width: 320,
  offsetTop: 0,
  scale: 1,
});

beforeEach(() => {
  view.height = 540;
  vi.stubGlobal("visualViewport", view);
  vi.stubGlobal("innerHeight", 540);
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
});
afterEach(() => vi.unstubAllGlobals());

it("scrolls only as far as the field and its button need", () => {
  // both already in view
  expect(toView(100, 200, 12, 258)).toBe(0);
  // the button is under the keys: up until it is just above them
  expect(toView(150, 300, 12, 258)).toBe(42);
  // too tall for the room, or above it: the top comes first
  expect(toView(100, 500, 12, 258)).toBe(88);
  expect(toView(-40, 60, 12, 258)).toBe(-52);
});

it("names the return key, and marks the page only while the keyboard is up over a field", async () => {
  const { container, unmount } = render(
    <>
      <PhoneKeys />
      <form>
        <input name="email" />
        <input name="password" type="password" />
        <button type="submit">Continue</button>
      </form>
    </>
  );
  const [email, password] = container.querySelectorAll("input");
  const keys = (height: number) =>
    act(() => {
      view.height = height;
      view.dispatchEvent(new Event("resize"));
    });
  // jsdom gives nothing a size: every field counts as drawn here
  for (const el of [email, password]) el.getClientRects = () => [1] as unknown as DOMRectList;

  // tapped before the watching had loaded: it is taken up all the same
  act(() => email.focus());
  await vi.waitFor(() => expect(email.enterKeyHint).toBe("next"));
  act(() => email.blur());

  keys(270);
  expect(document.documentElement.dataset.keys).toBeUndefined();
  keys(540);
  act(() => email.focus());
  expect(email.enterKeyHint).toBe("next");
  act(() => password.focus());
  expect(password.enterKeyHint).toBe("go");

  keys(270);
  expect(document.documentElement.dataset.keys).toBe("");
  expect(document.documentElement.style.getPropertyValue("--keys")).toBe("270px");
  keys(500);
  expect(document.documentElement.dataset.keys).toBeUndefined();

  keys(270);
  unmount();
  expect(document.documentElement.dataset.keys).toBeUndefined();
});
