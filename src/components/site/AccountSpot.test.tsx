// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const signOut = vi.hoisted(() => vi.fn(async () => {}));
const openUserProfile = vi.hoisted(() => vi.fn());
const who = vi.hoisted(() => ({
  user: null as null | { firstName: string; hasImage: boolean; imageUrl: string },
  /** false: the moment on a marketing page before Clerk has loaded */
  clerkHere: true,
}));
// who is signed in comes from the store that Clerk tells (lib/auth/who.ts), not from Clerk itself
vi.mock("@/lib/auth/who", () => ({
  useWho: () => ({
    isLoaded: who.clerkHere,
    isSignedIn: who.clerkHere,
    user: who.clerkHere ? who.user : null,
    clerk: who.clerkHere ? { signOut, openUserProfile } : null,
  }),
  clerkWhenHere: () => Promise.resolve({ signOut, openUserProfile }),
}));

import AccountSpot from "./AccountSpot";

beforeEach(() => {
  signOut.mockClear();
  who.clerkHere = true;
  who.user = { firstName: "Mari", hasImage: false, imageUrl: "https://img.example/stand-in.png" };
});
afterEach(cleanup);

describe("the picture at the top right of the site", () => {
  it("shows the person's initial, not Clerk's stand-in picture", () => {
    const { container } = render(<AccountSpot label="Go to your portal" />);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("button", { name: "Go to your portal" }).textContent).toBe("M");
  });

  it("shows their own picture when they have one, and their initial if it will not load", () => {
    who.user = { firstName: "Mari", hasImage: true, imageUrl: "https://img.example/mari.png" };
    const { container } = render(<AccountSpot label="Go to your portal" />);
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe("https://img.example/mari.png");
    fireEvent.error(img as HTMLImageElement);
    expect(container.querySelector("img")).toBeNull();
  });

  it("opens a menu with the portal and Sign out, which leads back to the home page", () => {
    render(<AccountSpot label="Go to your portal" />);
    const opener = screen.getByRole("button", { name: "Go to your portal" });
    expect(opener.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(opener);
    expect(opener.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: "Go to your portal" }).getAttribute("href")).toBe(
      "/portal"
    );
    expect(screen.getByRole("link", { name: "Billing" }).getAttribute("href")).toBe("/billing");
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    // Clerk ends the session, then the home page loads afresh (lib/auth/sign-out.ts)
    expect(signOut).toHaveBeenCalledWith(expect.any(Function));
  });

  it("answers a press on Sign out made before Clerk has loaded, once it has", async () => {
    who.clerkHere = false;
    render(<AccountSpot label="Go to your portal" />);
    fireEvent.click(screen.getByRole("button", { name: "Go to your portal" }));
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(signOut).not.toHaveBeenCalled();
    await act(async () => {});
    expect(signOut).toHaveBeenCalledWith(expect.any(Function));
  });

  it("closes on Escape, with the focus back on its button", () => {
    render(<AccountSpot label="Go to your portal" />);
    const opener = screen.getByRole("button", { name: "Go to your portal" });
    fireEvent.click(opener);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText("Sign out")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("closes when the focus moves on to the rest of the page", () => {
    render(
      <>
        <AccountSpot label="Go to your portal" />
        <a href="/next">Next</a>
      </>
    );
    fireEvent.click(screen.getByRole("button", { name: "Go to your portal" }));
    act(() => screen.getByRole("button", { name: "Sign out" }).focus());
    act(() => screen.getByRole("link", { name: "Next" }).focus());
    expect(screen.queryByText("Sign out")).toBeNull();
  });
});
