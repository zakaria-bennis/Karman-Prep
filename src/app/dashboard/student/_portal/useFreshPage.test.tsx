// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { useBackCloses } from "./play/backCloses";
import { useFreshPage } from "./useFreshPage";

// A refresh after a move that only wrote the address can load the whole page anew (useFreshPage.ts)
it("reads the page again at the address the student clicked to, never with a refresh", () => {
  const { result } = renderHook(() => useFreshPage());
  window.history.pushState(null, "", "/dashboard/student?page=library&subject=math");
  result.current();
  expect(router.replace).toHaveBeenCalledWith("/dashboard/student?page=library&subject=math", {
    scroll: false,
  });
  expect(router.refresh).not.toHaveBeenCalled();
});

// Asked for while the browser still stepped back over the closed quiz, the new numbers came and were thrown away
it("waits until the closed quiz's step has been taken back", async () => {
  router.replace.mockClear();
  const quiz = renderHook(() => useBackCloses(() => undefined));
  const { result } = renderHook(() => useFreshPage());
  let asked = 0;
  router.replace.mockImplementation(
    () => (asked = (window.history.state?.kpPlay as boolean) ? 1 : 2)
  );
  result.current();
  quiz.unmount();
  expect(router.replace).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1));
  expect(asked).toBe(2);
});
