// @vitest-environment jsdom
// An error the site's own screen catches must still reach whoever listens for errors on the window.
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("next/dynamic", () => ({ default: () => () => null }));
import SiteError from "./error";

const heard = vi.fn();
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("reportError", heard);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  heard.mockReset();
});

it("hands the error on, once", () => {
  const error = new Error("broken");
  const { rerender } = render(<SiteError error={error} reset={() => {}} />);
  rerender(<SiteError error={error} reset={() => {}} />);
  expect(heard).toHaveBeenCalledExactlyOnceWith(error);
});

it("leaves one the server made to the server's own report", () => {
  render(<SiteError error={Object.assign(new Error("x"), { digest: "1" })} reset={() => {}} />);
  expect(heard).not.toHaveBeenCalled();
});

it("works in a browser without reportError", () => {
  vi.stubGlobal("reportError", undefined);
  expect(() => render(<SiteError error={new Error("x")} reset={() => {}} />)).not.toThrow();
});
