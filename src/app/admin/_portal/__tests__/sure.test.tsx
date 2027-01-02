// @vitest-environment jsdom
// "Are you sure?" of the old tools, in the portal's sheet: one answer to one question, and no tool asks in the
// browser's own grey box.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DOUBLE_MS, Sheet, Toast } from "../client";
import { useSure } from "../sure";

const said = vi.fn();
function Tool() {
  const { sure, sheet } = useSure();
  return (
    <>
      <button onClick={async () => said(await sure({ title: "Delete it?", yes: "Delete" }))}>
        Ask
      </button>
      {sheet}
    </>
  );
}
beforeEach(() => {
  said.mockReset();
  vi.spyOn(Date, "now").mockReturnValue(1e12);
  render(<Tool />);
  fireEvent.click(screen.getByText("Ask"));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const press = (name: string) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));

it("takes a yes once it could be read, and only one", async () => {
  await press("Delete");
  expect(said).not.toHaveBeenCalled();
  vi.spyOn(Date, "now").mockReturnValue(1e12 + DOUBLE_MS);
  const yes = screen.getByRole("button", { name: "Delete" });
  await act(async () => (fireEvent.click(yes), void fireEvent.click(yes)));
  expect(said.mock.calls).toEqual([[true]]);
});

it("takes Not now and Escape as no", async () => {
  await press("Not now");
  expect(said.mock.calls).toEqual([[false]]);
  await act(async () => void fireEvent.click(screen.getByText("Ask")));
  await act(async () => void fireEvent.keyDown(window, { key: "Escape" }));
  expect(said.mock.calls).toEqual([[false], [false]]);
});

it("no admin page asks or tells in the browser's own box", () => {
  const files = execFileSync("git", [
    "ls-files",
    "-co",
    "--exclude-standard",
    "src/app/admin",
    "src/components/admin",
    "src/app/studio",
  ])
    .toString()
    .split("\n")
    .filter((f) => /\.tsx?$/.test(f) && !/test/.test(f));
  expect(files.length).toBeGreaterThan(100);
  const native = files.filter((f) => {
    const text = readFileSync(f, "utf8");
    return (
      /window\.(confirm|alert|prompt)\(|(?<![\w.])(alert|prompt)\(/.test(text) ||
      (/(?<![\w.])confirm\(/.test(text) && !/sure: confirm/.test(text))
    );
  });
  expect(native).toEqual([]);
});

it("a small message goes when a window opens, and the next one shows", async () => {
  const page = (text: string, open: boolean) => (
    <>
      <Toast said={text === "Saved." ? SAVED : { ok: true, text }} />
      <Sheet open={open} close={() => {}} title="Change this class">
        <p>In the window</p>
      </Sheet>
    </>
  );
  const SAVED = { ok: true, text: "Saved." };
  const { rerender } = render(page("Saved.", false));
  expect(screen.getByText("Saved.")).toBeTruthy();
  rerender(page("Saved.", true));
  await waitFor(() => expect(screen.queryByText("Saved.")).toBeNull());
  rerender(page("Moved.", false));
  expect(screen.getByText("Moved.")).toBeTruthy();
});
