// @vitest-environment jsdom
// The browser's Back (a swipe on an iPhone) while a quiz is up: it closes the quiz and stays on the screen the quiz
// was opened from. Closed by its own buttons, the quiz leaves no step behind.
import { act, cleanup, render } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { moveBegins } from "@/lib/student/moving";
import { useBackSteps } from "../backSteps";
import { afterTheWayBack, leaveStepBehind, useBackCloses } from "./backCloses";

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 30))));
const move = (go: () => void) =>
  act(async () => {
    go();
    await new Promise((r) => setTimeout(r, 30));
  });
const back = () => move(() => window.history.back());
const onIt = () => !!window.history.state?.kpPlay;
const at = () => window.location.search;

function Quiz({ onBack }: { onBack(): "stay" | void }) {
  useBackCloses(onBack);
  return null;
}

let page = 0;
beforeEach(() => {
  page += 1;
  window.history.pushState(null, "", `/dashboard/student?page=today${page}`);
  window.history.pushState({ router: "its own" }, "", `/dashboard/student?page=library${page}`);
});
afterEach(async () => {
  cleanup();
  await settle();
});

it("Back closes it and stays on the page; the next Back goes to the page before; Forward opens nothing", async () => {
  const onBack = vi.fn();
  const heard = vi.fn();
  window.addEventListener("popstate", heard);
  const quiz = render(<Quiz onBack={() => (onBack(), quiz.unmount())} />);
  expect(window.history.state).toEqual({ router: "its own", kpPlay: true });
  await back();
  expect(onBack).toHaveBeenCalledTimes(1);
  expect(at()).toBe(`?page=library${page}`);
  // nothing changed for the pages under it
  expect(heard).not.toHaveBeenCalled();
  window.removeEventListener("popstate", heard);
  await move(() => window.history.forward());
  expect(at()).toBe(`?page=library${page}`);
  expect(onBack).toHaveBeenCalledTimes(1);
  // opened again from there: the step it stands on is used, not a second one
  const again = render(<Quiz onBack={() => again.unmount()} />);
  await back();
  await back();
  expect(at()).toBe(`?page=today${page}`);
});

it("closed by its own button, it takes its step with it", async () => {
  const quiz = render(<Quiz onBack={() => {}} />);
  quiz.unmount();
  await settle();
  expect(onIt()).toBe(false);
  await back();
  expect(at()).toBe(`?page=today${page}`);
});

it("asked first, the student is still in the quiz, and the next Back asks again", async () => {
  const onBack = vi.fn(() => "stay" as const);
  render(<Quiz onBack={onBack} />);
  await back();
  expect(onIt()).toBe(true);
  await back();
  expect(onBack).toHaveBeenCalledTimes(2);
  expect(at()).toBe(`?page=library${page}`);
});

it("a refresh that wrote the step anew takes nothing from it", async () => {
  const onBack = vi.fn();
  render(<Quiz onBack={onBack} />);
  window.history.replaceState({ router: "again" }, "");
  await back();
  expect(onBack).toHaveBeenCalledTimes(1);
  expect(at()).toBe(`?page=library${page}`);
});

it("another quiz opened as this one closes has a step too, however close behind", async () => {
  const first = render(<Quiz onBack={() => {}} />);
  first.unmount();
  const onBack = vi.fn();
  const second = render(<Quiz onBack={onBack} />);
  await settle();
  expect(onIt()).toBe(true);
  second.unmount();
  // this one while the browser is still on the way back
  await act(async () => void (await new Promise((r) => setTimeout(r, 0))));
  render(<Quiz onBack={onBack} />);
  await settle();
  expect(onIt()).toBe(true);
  await back();
  expect(onBack).toHaveBeenCalledTimes(1);
  expect(at()).toBe(`?page=library${page}`);
});

it("going on from its ending to another page is never pulled back", async () => {
  const quiz = render(<Quiz onBack={() => {}} />);
  leaveStepBehind();
  quiz.unmount();
  await settle();
  window.history.pushState(null, "", `/learn/exam/${page}`);
  await settle();
  expect(window.location.pathname).toBe(`/learn/exam/${page}`);
  // nor is a page that had already changed when the quiz closed
  const other = render(<Quiz onBack={() => {}} />);
  window.history.pushState(null, "", `/learn/tests?n=${page}`);
  other.unmount();
  await settle();
  expect(window.location.pathname).toBe("/learn/tests");
});

it("one step only when React runs its effects twice", async () => {
  const before = window.history.length;
  render(
    <StrictMode>
      <Quiz onBack={() => {}} />
    </StrictMode>
  );
  await settle();
  expect(window.history.length).toBe(before + 1);
});

it("a step left behind does not pass for the quiz's own under what is opened in the page later", async () => {
  function Page({ open }: { open: readonly string[] }) {
    useBackSteps({ owner: "levels", on: true, open, show: () => {} });
    return null;
  }
  const before = render(<Quiz onBack={() => {}} />);
  leaveStepBehind();
  before.unmount();
  await settle();
  const page = render(<Page open={[]} />);
  page.rerender(<Page open={["a sitting"]} />);
  const onBack = vi.fn();
  render(<Quiz onBack={onBack} />);
  await back();
  expect(onBack).toHaveBeenCalledTimes(1);
});

// Exit pressed without a connection asked for the page, and the browser put its own "no internet" page there
it("asks for nothing while there is no connection, and asks once it is back", () => {
  const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  const then = vi.fn();
  afterTheWayBack(then);
  expect(then).not.toHaveBeenCalled();
  online.mockReturnValue(true);
  window.dispatchEvent(new Event("online"));
  expect(then).toHaveBeenCalledOnce();
  online.mockRestore();
});

it("what lies over another closes alone, and the one under it still has its step", async () => {
  const under = vi.fn();
  const over = vi.fn();
  render(<Quiz onBack={under} />);
  const top = render(<Quiz onBack={() => (over(), top.unmount())} />);
  await settle();
  await back();
  expect(over).toHaveBeenCalledTimes(1);
  expect(under).not.toHaveBeenCalled();
  expect(onIt()).toBe(true);
  await back();
  expect(under).toHaveBeenCalledTimes(1);
  expect(at()).toBe(`?page=library${page}`);
});

it("closed by its own button over another, it takes nothing from it", async () => {
  const under = vi.fn();
  render(<Quiz onBack={under} />);
  const top = render(<Quiz onBack={() => {}} />);
  top.unmount();
  await settle();
  expect(onIt()).toBe(true);
  await back();
  expect(under).toHaveBeenCalledTimes(1);
});

it("the page stays where it is scrolled to while it is up, and finds its place again after", async () => {
  const quiz = render(<Quiz onBack={() => quiz.unmount()} />);
  expect(window.history.scrollRestoration).toBe("manual");
  await back();
  expect(window.history.scrollRestoration).toBe("auto");
});

it("takes no step back while the student is on the way to another page: that would drop the move", async () => {
  const quiz = render(<Quiz onBack={() => {}} />);
  const back = vi.spyOn(window.history, "back");
  moveBegins("/learn/strategy/rw-transitions");
  quiz.unmount();
  await settle();
  expect(back).not.toHaveBeenCalled();
  moveBegins(window.location.href);
  const next = render(<Quiz onBack={() => {}} />);
  next.unmount();
  await settle();
  expect(back).toHaveBeenCalledTimes(1);
  back.mockRestore();
});
