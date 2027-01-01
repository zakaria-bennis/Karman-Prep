// @vitest-environment jsdom
// A new search is another list: it starts from its first ones, and keeps what else the address says.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  replace: vi.fn(),
  params: new URLSearchParams("role=parent&show=400"),
}));
const router = { replace: m.replace };
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/people",
  useRouter: () => router,
  useSearchParams: () => m.params,
}));
vi.mock("./AdminPortal", () => ({ SearchGlyph: () => null }));
import SearchBox from "./SearchBox";

it("starts a new search from its first ones", async () => {
  render(<SearchBox placeholder="Name" label="Find a person" />);
  fireEvent.change(screen.getByLabelText("Find a person"), { target: { value: "zoe" } });
  await waitFor(() =>
    expect(m.replace).toHaveBeenCalledWith("/admin/people?role=parent&q=zoe", { scroll: false })
  );
});
