// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { ThemeToggle } from "./ThemeToggle";

vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ isSignedIn: false }) }));
vi.mock("@/components/shared/ThemedClerkWidgets", () => ({ ThemedUserButton: () => null }));

let pathname = "/";
const theme = vi.hoisted(() => ({ toggleMode: vi.fn(), saving: false }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("@/components/shared/ThemeProvider", () => ({
  useTheme: () => theme,
}));

afterEach(() => {
  cleanup();
  theme.saving = false;
  vi.clearAllMocks();
});

describe("theme control readiness", () => {
  it("is disabled in server HTML and handles the first click after hydration exactly once", async () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(<ThemeToggle />);
    document.body.appendChild(container);
    const button = container.querySelector("button")!;
    expect(button).toBeDisabled();
    button.click();
    expect(theme.toggleMode).not.toHaveBeenCalled();

    let root: ReturnType<typeof hydrateRoot> | undefined;
    try {
      await act(async () => {
        root = hydrateRoot(container, <ThemeToggle />);
      });
      expect(button).toBeEnabled();
      fireEvent.click(button);
      expect(theme.toggleMode).toHaveBeenCalledTimes(1);
    } finally {
      await act(async () => root?.unmount());
      container.remove();
    }
  });

  it("remains disabled while an account preference is saving", () => {
    theme.saving = true;
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: "Toggle light and dark mode" });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(theme.toggleMode).not.toHaveBeenCalled();
  });
});

describe("floating theme control", () => {
  it("stays clear of student and parent portals, whose layouts supply theme controls", () => {
    for (const route of [
      "/dashboard/student",
      "/dashboard/student/scholarship",
      "/dashboard/parent",
      "/dashboard/parent/child-id",
      "/tutor/schedule",
      "/admin/users",
      "/learn",
      "/",
      "/program",
      "/private-tutoring",
      "/pricing",
      "/guarantee",
      "/faq",
      "/about",
      "/privacy",
    ]) {
      pathname = route;
      const view = render(<ThemeToggle floating />);
      expect(screen.queryByRole("button", { name: "Toggle light and dark mode" })).toBeNull();
      view.unmount();
    }
  });

  // signing up, joining and paying show no light and dark button at all (founder, 2026-11-25)
  it.each([
    "/auth/sign-in",
    "/auth/sign-up",
    "/onboarding/questionnaire",
    "/reserve/pay",
    "/billing",
    "/call",
    "/private-tutoring/start",
  ])("shows no floating control on %s", (route) => {
    pathname = route;
    render(<ThemeToggle floating />);
    expect(screen.queryByRole("button", { name: "Toggle light and dark mode" })).toBeNull();
  });
});
