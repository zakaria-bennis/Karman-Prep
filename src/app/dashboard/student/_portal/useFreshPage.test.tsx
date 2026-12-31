// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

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
