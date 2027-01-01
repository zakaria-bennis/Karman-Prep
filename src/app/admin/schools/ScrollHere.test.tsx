// @vitest-environment jsdom
// A new Chrome's scrollIntoView gives back a promise. Handed to React as an effect's clean-up, it failed the whole
// Schools page.
import { StrictMode } from "react";
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ScrollHere } from "./ScrollHere";

it("brings the row into view, and the page stands whatever the scroll gives back", () => {
  const scroll = vi.fn(() => Promise.resolve());
  Element.prototype.scrollIntoView = scroll as never;
  const { unmount } = render(
    <StrictMode>
      <ScrollHere>Found</ScrollHere>
    </StrictMode>
  );
  expect(scroll).toHaveBeenCalledWith({ block: "center" });
  expect(screen.getByText("Found")).toBeTruthy();
  expect(() => unmount()).not.toThrow();
});
