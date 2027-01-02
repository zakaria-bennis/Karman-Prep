// @vitest-environment jsdom
// The account panel holds a light and dark switch, two links and a button: it is not called a menu, which would
// promise arrow keys, and Escape hands the keyboard back to the button that opened it.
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

// a screen wide enough for the rail
vi.stubGlobal("matchMedia", (media: string) => ({
  media,
  matches: true,
  addEventListener: () => {},
  removeEventListener: () => {},
}));

it("is a named group, and Escape returns to its button", async () => {
  render(
    <AdminPortal name="Ada" email="ada@example.com" badges={{}}>
      <p>The page</p>
    </AdminPortal>
  );
  const button = screen.getByRole("button", { name: /Ada/ });
  expect(button).not.toHaveAttribute("aria-haspopup");
  fireEvent.click(button);
  const panel = await screen.findByRole("group", { name: "Account" });
  expect(button).toHaveAttribute("aria-controls", panel.id);
  expect(screen.queryByRole("menu")).toBeNull();
  expect(screen.queryByRole("menuitem")).toBeNull();
  within(panel).getByRole("link", { name: "Public site" }).focus();
  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => expect(document.activeElement).toBe(button));
});
