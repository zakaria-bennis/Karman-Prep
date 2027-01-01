// @vitest-environment jsdom
// A student's page that never comes is given up after a while, says so, and can be tried again.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { PAGE_GIVES_UP_MS } from "./askStudent";
import { useStudentView } from "./useStudentView";

function Page({ words }: { words?: boolean }) {
  const [got, again] = useStudentView("kid", words);
  return (
    <button onClick={again}>
      {got.state === "error" ? got.error : got.state === "ready" ? got.view.first : "Loading"}
    </button>
  );
}
const says = () => screen.getByRole("button").textContent;
const fetched = vi.fn();
const never = (_: string, { signal }: RequestInit) =>
  new Promise((_done, stop) => signal!.addEventListener("abort", () => stop(new Error("late"))));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetched);
});
afterEach(() => {
  cleanup();
  fetched.mockReset();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("gives up, and opens when it is tried again", async () => {
  fetched.mockImplementationOnce(never);
  render(<Page />);
  await act(() => vi.advanceTimersByTimeAsync(PAGE_GIVES_UP_MS - 1));
  expect(says()).toBe("Loading");
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(says()).toBe("This page didn't load. Check the connection and try again.");
  let come = (_: unknown) => {};
  fetched.mockImplementationOnce(() => new Promise((done) => (come = done)));
  act(() => screen.getByRole("button").click());
  expect(says()).toBe("Loading");
  await act(async () => come(Response.json({ ok: true, value: { first: "Leo" } })));
  expect(says()).toBe("Leo");
});

it("asks for the questions' words only for the page that shows them", async () => {
  fetched.mockImplementation(async () => Response.json({ ok: true, value: { first: "Leo" } }));
  await act(async () => void render(<Page />));
  await act(async () => void render(<Page words />));
  expect(fetched.mock.calls.map(([url]) => url)).toEqual([
    "/api/tutor/student?student=kid",
    "/api/tutor/student?student=kid&words=1",
  ]);
});
