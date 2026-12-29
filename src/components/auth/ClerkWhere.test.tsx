// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const page = vi.hoisted(() => ({ path: "/pricing" }));
vi.mock("next/navigation", () => ({ usePathname: () => page.path }));
// Clerk itself is loaded with import(); here a box stands where it would be
vi.mock("next/dynamic", () => ({
  default: () =>
    function Clerk({ children }: { children?: ReactNode }) {
      return <div data-testid="clerk">{children}</div>;
    },
}));

import { forgetWho, useWho } from "@/lib/auth/who";
import type { ClerkLook } from "./ClerkAll";
import ClerkWhere from "./ClerkWhere";

const look = {} as ClerkLook;

function Page() {
  const { isLoaded, isSignedIn } = useWho();
  return <main>{isLoaded ? (isSignedIn ? "signed in" : "nobody") : "not known yet"}</main>;
}

function setCookie(value: string) {
  Object.defineProperty(document, "cookie", { configurable: true, get: () => value });
}

beforeEach(() => {
  page.path = "/pricing";
  setCookie("");
});
afterEach(() => {
  cleanup();
  act(() => forgetWho());
});

describe("where Clerk is loaded", () => {
  it("is not loaded on a marketing page for a visitor with no session, who is known to be nobody at once", () => {
    render(
      <ClerkWhere look={look}>
        <Page />
      </ClerkWhere>
    );
    expect(screen.queryByTestId("clerk")).toBeNull();
    expect(screen.getByRole("main").textContent).toBe("nobody");
  });

  it("is loaded beside a marketing page, not around it, for someone signed in", () => {
    setCookie("theme=dark; __client_uat=1767000000");
    render(
      <ClerkWhere look={look}>
        <Page />
      </ClerkWhere>
    );
    const clerk = screen.getByTestId("clerk");
    expect(clerk.contains(screen.getByRole("main"))).toBe(false);
    // Clerk says who it is when it has loaded (ClerkAll.tsx): until then nothing is claimed
    expect(screen.getByRole("main").textContent).toBe("not known yet");
  });

  it("stays around every other page, as before", () => {
    for (const path of ["/dashboard/student", "/auth/sign-in", "/reserve", "/no-such-page"]) {
      page.path = path;
      render(
        <ClerkWhere look={look}>
          <Page />
        </ClerkWhere>
      );
      expect(screen.getByTestId("clerk").contains(screen.getByRole("main")), path).toBe(true);
      cleanup();
    }
  });
});
