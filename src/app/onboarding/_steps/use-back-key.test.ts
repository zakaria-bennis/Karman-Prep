// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useBackCloses, useBackKey } from "./use-back-key";

afterEach(cleanup);
const back = () => window.dispatchEvent(new PopStateEvent("popstate"));

it("Back closes what is open over the last screen, and only then goes a question back", () => {
  const onBack = vi.fn();
  const close = vi.fn();
  renderHook(() => useBackKey({ ready: true, depth: 9, onBack }));
  const { rerender } = renderHook(({ open }) => useBackCloses(open, close), {
    initialProps: { open: true },
  });
  back();
  expect(close).toHaveBeenCalledOnce();
  expect(onBack).not.toHaveBeenCalled();
  rerender({ open: false });
  back();
  expect(onBack).toHaveBeenCalledOnce();
});
