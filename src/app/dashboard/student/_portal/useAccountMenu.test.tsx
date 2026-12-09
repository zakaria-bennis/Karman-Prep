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
        </div>
      )}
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
});
