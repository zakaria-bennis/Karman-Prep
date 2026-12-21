// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  account: {
    user: null as null | {
      id: string;
      unsafeMetadata: Record<string, unknown>;
      reload: () => Promise<void>;
    },
    isLoaded: true,
  },
  save: vi.fn(),
  mode: vi.fn(),
}));
vi.mock("@clerk/nextjs", () => ({ useUser: () => mock.account }));
vi.mock("@/app/appearance/actions", () => ({
  saveThemePreference: mock.save,
  saveModePreference: mock.mode,
}));
import { ThemeProvider, useTheme } from "./ThemeProvider";
// the light and dark switches the portals and the site header draw, reduced to what this provider gives them
function ThemeToggle() {
  const { toggleMode, saving } = useTheme();
  return (
    <button
      type="button"
      disabled={saving}
      onClick={toggleMode}
      aria-label="Toggle light and dark mode"
    >
      Mode
    </button>
  );
}
function Controls() {
  const { theme, setTheme, notice, saving } = useTheme();
  return (
    <>
      <output>{theme}</output>
      <button disabled={saving} onClick={() => setTheme("sage")}>
        Sage
      </button>
      <p>{notice}</p>
    </>
  );
}
beforeEach(() => {
  localStorage.clear();
  document.documentElement.dataset.theme = "observatory";
  document.documentElement.classList.add("dark");
  mock.account = {
    user: {
      id: "a",
      unsafeMetadata: { karmanTheme: "paper", existing: "keep" },
      reload: async () => {},
    },
    isLoaded: true,
  };
  mock.save.mockReset().mockResolvedValue(undefined);
  mock.mode.mockReset().mockResolvedValue(undefined);
});
describe("account theme persistence", () => {
  it("restores the account choice and saves only the selected ID", async () => {
    render(
      <ThemeProvider>
        <Controls />
      </ThemeProvider>
    );
    expect(screen.getByRole("status")).toHaveTextContent("paper");
    fireEvent.click(screen.getByText("Sage"));
    await waitFor(() => expect(screen.getByText("Saved to your account.")).toBeInTheDocument());
    expect(mock.save).toHaveBeenCalledWith("sage");
    expect(localStorage.getItem("karman-theme:a")).toBe("sage");
    expect(localStorage.getItem("karman-theme:active")).toBe("sage");
    expect(mock.account.user?.unsafeMetadata.existing).toBe("keep");
  });
  it("reports a sync failure without claiming an account save", async () => {
    mock.save.mockRejectedValue(new Error("Offline"));
    render(
      <ThemeProvider>
        <Controls />
      </ThemeProvider>
    );
    fireEvent.click(screen.getByText("Sage"));
    await screen.findByText(/Account sync failed/);
    expect(document.documentElement.dataset.theme).toBe("sage");
    expect(screen.getByText("Sage")).toBeEnabled();
  });
  it("isolates accounts and restores a new account rather than the previous device choice", () => {
    const rendered = render(
      <ThemeProvider>
        <Controls />
      </ThemeProvider>
    );
    localStorage.setItem("karman-theme:a", "rose");
    mock.account = {
      user: { id: "b", unsafeMetadata: {}, reload: async () => {} },
      isLoaded: true,
    };
    rendered.rerender(
      <ThemeProvider>
        <Controls />
      </ThemeProvider>
    );
    expect(document.documentElement.dataset.theme).toBe("observatory");
  });
  it("migrates the old visitor preference without assigning it to a signed-in account", () => {
    localStorage.setItem("karman-theme", "light");
    mock.account = { user: null, isLoaded: true };
    render(
      <ThemeProvider>
        <Controls />
      </ThemeProvider>
    );
    expect(document.documentElement.dataset.theme).toBe("ivory");
    fireEvent.click(screen.getByText("Sage"));
    expect(mock.save).not.toHaveBeenCalled();
  });
  it("keeps the explicit device choice when account metadata is stale", () => {
    localStorage.setItem("karman-theme:a", "forest");
    render(
      <ThemeProvider>
        <Controls />
      </ThemeProvider>
    );
    expect(document.documentElement.dataset.theme).toBe("forest");
    expect(localStorage.getItem("karman-theme:active")).toBe("forest");
  });
  it("switches by keyboard and remembers the last palette in each mode", async () => {
    const user = userEvent.setup();
    mock.account = { user: null, isLoaded: true };
    localStorage.setItem("karman-theme:visitor", "sage");
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );
    const darkButton = screen.getByRole("button", { name: "Toggle light and dark mode" });
    await user.tab();
    expect(darkButton).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(document.documentElement.dataset.theme).toBe("observatory");
    expect(screen.getByRole("button", { name: "Toggle light and dark mode" })).toBeInTheDocument();
    await user.keyboard(" ");
    expect(document.documentElement.dataset.theme).toBe("sage");
    expect(localStorage.getItem("karman-theme:active")).toBe("sage");
  });
  it("lets a visitor switch while account loading and keeps that choice on load", async () => {
    mock.account = { user: null, isLoaded: false };
    const rendered = render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: "Toggle light and dark mode" }));
    expect(document.documentElement.dataset.theme).toBe("ivory");
    mock.account = {
      user: { id: "a", unsafeMetadata: { karmanTheme: "paper" }, reload: async () => {} },
      isLoaded: true,
    };
    rendered.rerender(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );
    await waitFor(() => expect(mock.save).toHaveBeenCalledWith("ivory"));
    expect(document.documentElement.dataset.theme).toBe("ivory");
    expect(localStorage.getItem("karman-theme:a")).toBe("ivory");
  });
});

// Public route changes must not reset a deliberate visitor choice.
it("defaults to dark and restores the visitor choice after a provider remount", () => {
  mock.account = { user: null, isLoaded: true };
  const first = render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>
  );
  expect(document.documentElement.dataset.theme).toBe("observatory");
  fireEvent.click(screen.getByRole("button", { name: "Toggle light and dark mode" }));
  expect(document.documentElement.dataset.theme).toBe("ivory");
  first.unmount();
  const second = render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>
  );
  expect(document.documentElement.dataset.theme).toBe("ivory");
  fireEvent.click(screen.getByRole("button", { name: "Toggle light and dark mode" }));
  expect(document.documentElement.dataset.theme).toBe("observatory");
  second.unmount();
  render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>
  );
  expect(document.documentElement.dataset.theme).toBe("observatory");
});

// The switch a person just used sticks (founder, 2026-12-05): on a signed-in screen with the portal's
// dark choice kept, choosing light keeps light, and the next page load does not undo it.
it("keeps the darkness the switch picked as the light or dark choice", () => {
  mock.account = { user: null, isLoaded: true };
  window.history.replaceState(null, "", "/learn/tests");
  localStorage.setItem("karman-site-theme", "dark");
  const first = render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: "Toggle light and dark mode" }));
  expect(document.documentElement.dataset.theme).toBe("ivory");
  expect(localStorage.getItem("karman-site-theme")).toBe("light");
  expect(document.documentElement.getAttribute("data-kp-mode")).toBe("light");
  first.unmount();
  render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>
  );
  expect(document.documentElement.dataset.theme).toBe("ivory");
  window.history.replaceState(null, "", "/");
});

// One choice, whichever switch made it: a light or dark switch saves a student's choice with the account.
it("saves the switch's light or dark with the account", async () => {
  render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: "Toggle light and dark mode" }));
  // the account's palette is the light "paper", so the switch picks dark
  await waitFor(() => expect(mock.mode).toHaveBeenCalledWith(true));
  expect(localStorage.getItem("karman-site-theme")).toBe("dark");
});

// A light or dark the account did not take says so, as a palette the account did not take does.
it.each([
  ["a signed-in student", true],
  ["a browser that does not know who is signed in yet", false],
])(
  "says the account sync failed when the light or dark save fails, for %s",
  async (_who, signedIn) => {
    if (!signedIn) mock.account = { user: null, isLoaded: true };
    mock.mode.mockReset().mockRejectedValue(new Error("offline"));
    render(
      <ThemeProvider>
        <Controls />
        <ThemeToggle />
      </ThemeProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: "Toggle light and dark mode" }));
    expect(
      await screen.findByText(
        "Saved on this device. Account sync failed; choose it again to retry."
      )
    ).toBeInTheDocument();
  }
);
