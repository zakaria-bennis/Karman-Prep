// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import Sheet from "./Sheet";

const wait = (ms: number) => act(() => new Promise<void>((done) => setTimeout(done, ms)));

function Page() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        New class
      </button>
      <Sheet open={open} title="A new class" onClose={() => setOpen(false)}>
        <p>Name</p>
      </Sheet>
    </>
  );
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: q.includes("max-width: 719px"),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});

it("on a phone Back closes the sheet and stays on the page", async () => {
  const left = vi.fn();
  window.addEventListener("popstate", left);
  render(<Page />);
  const entries = window.history.length;
  act(() => screen.getByRole("button", { name: "New class" }).click());
  await wait(30);
  expect(window.history.length).toBe(entries + 1);
  act(() => window.history.back());
  await wait(400);
  expect(screen.queryByRole("dialog")).toBeNull();
  // the router is not told: the page has not changed
  expect(left).not.toHaveBeenCalled();

  // closed by its own button, its entry goes with it
  act(() => screen.getByRole("button", { name: "New class" }).click());
  await wait(30);
  act(() => screen.getByRole("button", { name: "Close" }).click());
  await wait(400);
  expect((window.history.state as { karmanSheet?: number } | null)?.karmanSheet).toBeUndefined();
  expect(left).not.toHaveBeenCalled();
  window.removeEventListener("popstate", left);
});
