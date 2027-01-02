// @vitest-environment jsdom
// An empty Mistake Log says why it is empty, and offers each way out of it.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LogEmpty } from "./MistakeLogEmpty";

afterEach(cleanup);
const show = (sifted: boolean) => {
  const [onSpan, onEverything] = [vi.fn(), vi.fn()];
  render(
    <LogEmpty
      shown="To fix"
      span="Day"
      sifted={sifted}
      next="Week"
      onSpan={onSpan}
      onEverything={onEverything}
      onLast={vi.fn()}
    />
  );
  return { onSpan, onEverything };
};

it("with a subject chosen, never says there are no mistakes at all, and drops the choice in one press", () => {
  const { onEverything } = show(true);
  expect(screen.getByRole("heading")).toHaveTextContent("No mistakes today for what you picked");
  fireEvent.click(screen.getByRole("button", { name: "Show all subjects and activities" }));
  expect(onEverything).toHaveBeenCalled();
});

it("with nothing chosen, looks further back", () => {
  const { onSpan } = show(false);
  expect(screen.getByRole("heading").textContent).toBe("No mistakes today");
  expect(screen.getAllByRole("button")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "See this week" }));
  expect(onSpan).toHaveBeenCalledWith("Week");
});
