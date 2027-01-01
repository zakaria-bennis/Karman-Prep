// @vitest-environment jsdom
// The animals' file can fail to load. Only the animal is missing then: Karman stands in its place, at its size and in
// what it wears, and the page around it stays.
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Dressed } from "./accessories";

vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));
// the loader the app itself is built with; the one a test would find draws nothing for a file that failed
vi.mock("next/dynamic", async () => {
  const m = await import("next/dist/shared/lib/app-dynamic");
  const at = m.default as unknown as { default?: unknown };
  return { default: at.default ?? at };
});
vi.mock("./DressedAnimal", () => {
  throw new Error("Failed to load chunk");
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("Karman stands in for an animal that did not load, and the page stays", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const fox = render(<Dressed face="fox" outfit={{ head: "0" }} size={120} />);
  const karman = fox.container.querySelectorAll("svg *").length;
  cleanup();
  const { container } = render(
    <main>
      <p>Homework</p>
      <Dressed face="owl" outfit={{ head: "0" }} size={120} />
    </main>
  );
  await waitFor(() => expect(container.querySelector("svg")).toBeTruthy());
  expect(container.querySelectorAll("svg *").length).toBe(karman);
  expect(container.querySelector("[data-animal]")).toBeNull();
  expect(screen.getByText("Homework")).toBeTruthy();
});
