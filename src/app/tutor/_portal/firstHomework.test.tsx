// @vitest-environment jsdom
// The homework list read with the page (firstHomework.ts): it is there before anything is asked for, and is let
// go once the list has been read again.
import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { StudentHomework } from "@/lib/tutor-portal/homework-list";
import { FirstHomework, useHomework } from "./useHomework";

const of = (clerkId: string, titles: string[]): StudentHomework => ({
  clerkId,
  zone: "UTC",
  items: titles.map((title) => ({
    id: title,
    title,
    dueOn: "2099-01-01",
    state: "incomplete",
    score: null,
    progress: "",
    mine: false,
  })),
});

function List() {
  const { list } = useHomework(["a"], []);
  return (
    <p>
      {list
        ? (list
            .get("a")
            ?.items.map((x) => x.title)
            .join() ?? "")
        : "not read"}
    </p>
  );
}

afterEach(() => vi.unstubAllGlobals());

it("shows the page's own list at first, then the one read again, and never the old one after", async () => {
  let answer: (r: Response) => void = () => {};
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise<Response>((go) => (answer = go)))
  );
  const first = { list: [of("a", ["Old"])] as StudentHomework[] | null };
  const page = (
    <FirstHomework.Provider value={first}>
      <List />
    </FirstHomework.Provider>
  );
  const { unmount } = render(page);
  expect(screen.getByText("Old")).toBeTruthy();
  await act(async () => answer(Response.json({ list: [of("a", ["New"])], offers: {} })));
  expect(screen.getByText("New")).toBeTruthy();
  unmount();
  render(page);
  expect(screen.getByText("not read")).toBeTruthy();
});
