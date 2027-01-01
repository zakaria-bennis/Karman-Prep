import { fireEvent, screen, within } from "@testing-library/react";
import { vi } from "vitest";
import { DOUBLE_MS } from "../client";

/** Reads the question in the portal's sheet, and presses the button that does it. Never the browser's own box. */
export async function sayYes(title: string, button: string): Promise<void> {
  const sheet = await screen.findByRole("dialog", { name: title });
  const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now() + DOUBLE_MS + 1);
  fireEvent.click(within(sheet).getByRole("button", { name: button }));
  clock.mockRestore();
}
