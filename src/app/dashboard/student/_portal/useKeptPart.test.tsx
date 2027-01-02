// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, expect, it } from "vitest";
import { useKeptPart } from "./useKeptPart";

const PARTS = ["Cards", "Box", "Coins"] as const;
const open = (owner = "rewards") => renderHook(() => useKeptPart(owner, PARTS));

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "");
});

it("comes back to the part that was open after a refresh, and back to the first when it was chosen last", () => {
  const first = open();
  expect(first.result.current[0]).toBe("Cards");
  act(() => first.result.current[1]("Coins"));
  first.unmount();
  const again = open();
  expect(again.result.current[0]).toBe("Coins");
  act(() => again.result.current[1]("Cards"));
  again.unmount();
  expect(open().result.current[0]).toBe("Cards");
});

it("takes no other page's part for its own", () => {
  const first = open();
  act(() => first.result.current[1]("Coins"));
  first.unmount();
  expect(open("progress").result.current[0]).toBe("Cards");
});

it("leaves the step it came from as it was when a page opens over it", () => {
  const first = open();
  act(() => first.result.current[1]("Coins"));
  first.unmount();
  let left: unknown;
  // as the shell does: the page is drawn anew, and then its step is pushed
  renderHook(() => {
    useKeptPart("rewards", PARTS);
    useEffect(() => {
      left ??= window.history.state;
    });
  });
  expect(left).toMatchObject({ kpPart: { part: "Coins" } });
});
