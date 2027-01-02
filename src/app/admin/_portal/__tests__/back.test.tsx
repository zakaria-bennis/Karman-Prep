// @vitest-environment jsdom
// The browser's Back asks before typed words are thrown away, and never keeps a person on the page.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useState } from "react";
import { leaving, useAskBeforeLeaving, useUnsaved } from "../unsaved";
import { sayYes } from "./say-yes";

function Page() {
  const [words, setWords] = useState("");
  const { sheet } = useAskBeforeLeaving();
  useUnsaved(words !== "");
  return (
    <>
      <textarea aria-label="Words" value={words} onChange={(e) => setWords(e.target.value)} />
      <button onClick={() => leaving(() => setWords(""))}>Cancel</button>
      {sheet}
    </>
  );
}
const appHeard = vi.fn();
const wait = (ms = 40) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));
const asked = () => screen.queryByRole("dialog", { name: "Throw away what you typed?" });
const type = (value: string) =>
  fireEvent.change(screen.getByLabelText("Words"), { target: { value } });

beforeEach(async () => {
  window.history.pushState({ __NA: true }, "", "/admin/curriculum");
  window.history.pushState({ __NA: true }, "", "/admin/curriculum/ma-00");
  appHeard.mockReset();
  window.addEventListener("popstate", appHeard);
});
afterEach(async () => {
  cleanup();
  await wait();
  window.removeEventListener("popstate", appHeard);
});

it("Back asks, and staying keeps the words however often it is pressed", async () => {
  render(<Page />);
  type("half a page");
  for (let i = 0; i < 2; i++) {
    window.history.back();
    await waitFor(() => expect(asked()).toBeTruthy());
    expect(window.location.pathname).toBe("/admin/curriculum/ma-00");
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(asked()).toBeNull());
  }
  expect(screen.getByLabelText("Words")).toHaveValue("half a page");
  expect(appHeard).not.toHaveBeenCalled();
});

it("a yes goes back to the page before, and the app hears it", async () => {
  render(<Page />);
  type("half a page");
  window.history.back();
  await waitFor(() => expect(asked()).toBeTruthy());
  await sayYes("Throw away what you typed?", "Throw it away");
  await waitFor(() => expect(window.location.pathname).toBe("/admin/curriculum"));
  expect(appHeard).toHaveBeenCalledTimes(1);
});

it("with nothing typed, or taken back, Back is the browser's own", async () => {
  render(<Page />);
  type("half a page");
  type("");
  await wait();
  expect(appHeard).not.toHaveBeenCalled();
  window.history.back();
  await waitFor(() => expect(window.location.pathname).toBe("/admin/curriculum"));
  expect(asked()).toBeNull();
  expect(appHeard).toHaveBeenCalledTimes(1);
});

it("words thrown away by a button leave no extra step behind", async () => {
  render(<Page />);
  type("half a page");
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await sayYes("Throw away what you typed?", "Throw it away");
  await waitFor(() => expect(screen.getByLabelText("Words")).toHaveValue(""));
  await wait();
  window.history.back();
  await waitFor(() => expect(window.location.pathname).toBe("/admin/curriculum"));
});

it("words typed again while the last step is still going are asked about too, and he is never held", async () => {
  render(<Page />);
  type("half a page");
  type("");
  await new Promise((r) => setTimeout(r, 0)); // the step has begun to go
  type("another page");
  await wait();
  window.history.back();
  await waitFor(() => expect(asked()).toBeTruthy());
  await sayYes("Throw away what you typed?", "Throw it away");
  await waitFor(() => expect(window.location.pathname).toBe("/admin/curriculum"));
});

it("after a yes to a link the first Back shows the page he left, once", async () => {
  const go = (e: React.MouseEvent) => {
    e.preventDefault();
    // as the router does it: the new page is fetched first, and the old one stands until then
    setTimeout(() => {
      window.history.pushState({ __NA: true }, "", "/admin/people");
      cleanup();
    }, 15);
  };
  render(
    <>
      <Page />
      <a href="/admin/people" onClick={go}>
        People
      </a>
    </>
  );
  type("half a page");
  fireEvent.click(screen.getByText("People"));
  await sayYes("Throw away what you typed?", "Throw it away");
  await waitFor(() => expect(window.location.pathname).toBe("/admin/people"));
  await wait();
  window.history.back();
  await waitFor(() => expect(window.location.pathname).toBe("/admin/curriculum/ma-00"));
  window.history.back();
  await waitFor(() => expect(window.location.pathname).toBe("/admin/curriculum"));
});

it("after a reload the first Back is a page back, not the same page again", async () => {
  render(<Page />);
  type("half a page");
  const state = window.history.state;
  // the browser comes back to the entry he was on, and to nothing that was in memory
  cleanup();
  await wait();
  window.history.pushState(state, "", window.location.href);
  render(<Page />);
  await wait();
  window.history.back();
  await waitFor(() => expect(window.location.pathname).toBe("/admin/curriculum"));
  expect(asked()).toBeNull();
});
