// @vitest-environment jsdom
// A phone's More: Escape closes it and hands the keyboard back to the button that opened it.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin",
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), prefetch: vi.fn() }),
}));
vi.mock("next/font/local", () => ({ default: () => ({ variable: "", className: "" }) }));
vi.mock("./CommandBar", () => ({ default: () => null }));
vi.mock("./late", () => ({ LateWords: () => null }));
vi.mock("@/components/portal-kit/PortalPlace", () => ({
  PortalPlace: () => null,
  default: () => null,
}));
vi.mock("@/app/dashboard/student/_portal/useSignOut", () => ({
  useSignOut: () => ({ signOut: vi.fn(), leaving: false }),
}));
import AdminPortal from "./AdminPortal";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    disconnect() {}
  }
);
vi.stubGlobal("matchMedia", (media: string) => ({
  media,
  matches: false,
  addEventListener: () => {},
  removeEventListener: () => {},
}));

it("gives the keyboard back to More", async () => {
  render(
    <AdminPortal name="Ada" email="ada@example.com" badges={{}}>
      <p>The page</p>
    </AdminPortal>
  );
  const button = await screen.findByRole("button", { name: "More" });
  fireEvent.click(button);
  const sheet = await screen.findByRole("dialog", { name: "More" });
  within(sheet).getByRole("link", { name: "Student view" }).focus();
  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => expect(document.activeElement).toBe(button));
});
