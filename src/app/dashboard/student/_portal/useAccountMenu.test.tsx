// @vitest-environment jsdom
import { useRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useAccountMenu, useEscapeStat } from "./useShellEffects";

/** A number's page in Progress with the desktop account menu open over it, as the portal draws them. */
function Page({ leaveStat }: { leaveStat: () => void }) {
  const [menu, setMenu] = useState(true);
  const dir = useRef(0);
  useEscapeStat(true, dir, leaveStat);
  useAccountMenu(menu, () => setMenu(false));
  return (
    <main>
      {menu && (
        <div data-account role="menu" aria-label="Account">
          <button type="button">Settings</button>
          <button type="button">Sign out</button>
        </div>
      )}
      <button type="button" data-account aria-expanded={menu}>
        Liam, account
      </button>
      <a href="#page">The page</a>
    </main>
  );
}

afterEach(cleanup);

describe("Escape with the account menu open", () => {
  it("closes only the menu; the next Escape leaves the number's page", () => {
    const leaveStat = vi.fn();
    render(<Page leaveStat={leaveStat} />);
    act(() => screen.getByRole("button", { name: "Settings" }).focus());
    fireEvent.keyDown(screen.getByRole("button", { name: "Settings" }), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(leaveStat).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(leaveStat).toHaveBeenCalledTimes(1);
  });

  it("closes on a press outside it", () => {
    render(<Page leaveStat={() => {}} />);
    fireEvent.pointerDown(screen.getByRole("main"));
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("gives the keyboard back to the button that opened it", () => {
    render(<Page leaveStat={() => {}} />);
    act(() => screen.getByRole("button", { name: "Settings" }).focus());
    fireEvent.keyDown(screen.getByRole("button", { name: "Settings" }), { key: "Escape" });
    expect(document.activeElement?.textContent).toBe("Liam, account");
  });

  it("is walked with the arrows, round its ends", () => {
    render(<Page leaveStat={() => {}} />);
    act(() => screen.getByRole("button", { name: "Liam, account" }).focus());
    const press = (key: string) => {
      fireEvent.keyDown(document.activeElement!, { key });
      return document.activeElement?.textContent;
    };
    expect(press("ArrowDown")).toBe("Settings");
    expect(press("ArrowDown")).toBe("Sign out");
    expect(press("ArrowDown")).toBe("Settings");
    expect(press("ArrowUp")).toBe("Sign out");
    expect(press("Home")).toBe("Settings");
    expect(press("End")).toBe("Sign out");
  });

  it("closes when the keyboard goes on to the page", () => {
    render(<Page leaveStat={() => {}} />);
    act(() => screen.getByRole("button", { name: "Settings" }).focus());
    expect(screen.queryByRole("menu")).not.toBeNull();
    act(() => screen.getByRole("link", { name: "The page" }).focus());
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
