// @vitest-environment jsdom
// "Opening that question on its own." is there while it opens, and not after.
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { PreviewToolbar } from "./PreviewToolbar";

it("stops saying a question is opening once it is open", () => {
  const ID = "55555555-5555-4555-8555-555555555555";
  const draw = (id?: string) => (
    <PreviewToolbar
      list={{ page: 1, id } as never}
      files={[]}
      device={"full" as never}
      currentIndex={0}
      totalCount={1}
      onChangeFilter={vi.fn()}
      onChangeDevice={vi.fn()}
      onPrev={vi.fn()}
      onNext={vi.fn()}
      onClearFilters={vi.fn()}
      onOpenCheatSheet={vi.fn()}
      onJumpToId={() => "asked"}
    />
  );
  const { rerender } = render(draw());
  fireEvent.change(screen.getByLabelText("Jump to question ID"), { target: { value: ID } });
  fireEvent.click(screen.getByRole("button", { name: "Jump" }));
  expect(screen.getByText("Opening that question on its own.")).toBeInTheDocument();
  rerender(draw(ID));
  expect(screen.queryByText("Opening that question on its own.")).toBeNull();
});
