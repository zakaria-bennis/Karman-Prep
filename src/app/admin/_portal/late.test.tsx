// @vitest-environment jsdom
// A verdict whose row was left before it was saved: a failure is said by the portal, not lost.
import { act, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
import { Toast } from "./client";
import { LateWords, saveLate } from "./late";

it("says what was not saved, wherever he is by then, and reads the page again", async () => {
  render(<LateWords />);
  await act(() => saveLate(Promise.resolve({ ok: true }), "A score report was not marked fake."));
  expect(refresh).toHaveBeenCalledOnce();
  expect(screen.queryByText(/not marked/)).toBeNull();
  await act(() =>
    saveLate(
      Promise.resolve({ ok: false, error: "Somebody decided it." }),
      "A score report was not marked fake."
    )
  );
  expect(screen.getByText("A score report was not marked fake. Somebody decided it.")).toBeTruthy();
  await act(() =>
    saveLate(Promise.reject(new Error("down")), "A score report was not marked real.")
  );
  expect(screen.getByText(/not marked real\. That did not go through/)).toBeTruthy();
});

it("keeps the words of a button that left the page with its row", async () => {
  const words = { ok: true, text: "Taken out of the class." };
  const page = (row: boolean) => (
    <>
      {row && <Toast said={words} />}
      <LateWords />
    </>
  );
  const { rerender } = render(page(true));
  expect(await screen.findByText(words.text)).toBeTruthy();
  refresh.mockClear();
  rerender(page(false));
  expect(screen.getByText(words.text)).toBeTruthy();
  expect(refresh).not.toHaveBeenCalled();
});
