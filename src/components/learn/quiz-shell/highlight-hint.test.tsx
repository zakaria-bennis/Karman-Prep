// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useShellTools } from "./ShellTools";

const pickUp = (touch: boolean) => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: touch && query === "(pointer: coarse)",
  }));
  const setHint = vi.fn();
  const s = {
    highlighterOn: false,
    setHighlighterOn: vi.fn(),
    annotations: { nextColor: () => "yellow", add: vi.fn() },
  };
  const { result } = renderHook(() =>
    useShellTools({
      s: s as never,
      q: undefined,
      mode: {} as never,
      setCalcOpen: vi.fn(),
      setDialog: vi.fn(),
      setHint,
      setSaveNotice: vi.fn(),
    })
  );
  result.current.toggleHighlighter();
  return setHint.mock.calls[0][0] as string;
};

afterEach(() => vi.unstubAllGlobals());

describe("how the highlighter is put away", () => {
  it("names a key where there is a keyboard", () => {
    expect(pickUp(false)).toContain("Esc");
  });

  it("names the button on a phone, which has no Esc", () => {
    expect(pickUp(true)).not.toContain("Esc");
    expect(pickUp(true)).toContain("Tap Highlight");
  });
});
