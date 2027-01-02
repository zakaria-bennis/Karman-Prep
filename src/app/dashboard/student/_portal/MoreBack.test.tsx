// @vitest-environment jsdom
// More on the phone's bar: Back turns it to its first pictures, and so does coming back to one of their pages.
import { act, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { MoreBack } from "./MoreBack";
import type { Page } from "./plans";

const away: Page[] = ["rewards"];
const bar = (page: Page, turned: boolean, onTurn: (to: boolean) => void) => (
  <MoreBack page={page} turned={turned} away={away} onTurn={onTurn} />
);

it("Back turns the bar and stays on the page", async () => {
  window.history.pushState(null, "", "/dashboard/student?page=library");
  window.history.pushState(null, "", "/dashboard/student?page=homework");
  const onTurn = vi.fn();
  const view = render(bar("homework", false, onTurn));
  view.rerender(bar("homework", true, onTurn));
  onTurn.mockClear();
  await act(async () => {
    window.history.back();
    await new Promise((r) => setTimeout(r, 30));
  });
  expect(onTurn).toHaveBeenCalledWith(false);
  expect(window.location.search).toBe("?page=homework");
  view.unmount();
});

it("behind More the bar stays turned; on one of its first pages it turns back", () => {
  const onTurn = vi.fn();
  const view = render(bar("homework", true, onTurn));
  onTurn.mockClear();
  view.rerender(bar("rewards", true, onTurn));
  expect(onTurn).not.toHaveBeenCalled();
  view.rerender(bar("homework", true, onTurn));
  expect(onTurn).toHaveBeenCalledWith(false);
});
