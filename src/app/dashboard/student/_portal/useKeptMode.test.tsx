// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { KeptModeScript } from "@/components/portal-kit/KeptModeScript";
import { MODE_KEY, shellModeScript } from "@/lib/themes/portal-mode";
import { useKeptMode } from "./useShellEffects";

/** A portal root as parent, tutor, school and admin draw theirs. */
function Root({ look = null }: { look?: "dark" | "light" | null }) {
  const [dark] = useKeptMode(look);
  return <div data-testid="root" data-mode={dark ? "dark" : "light"} />;
}
const root = () => screen.getByTestId("root");

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/dashboard/parent");
  document.documentElement.removeAttribute("data-kp-mode");
});
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("a portal's light or dark, kept in this browser", () => {
  it("wears a light choice from its first frame, and never keeps the dark first guess", () => {
    localStorage.setItem(MODE_KEY, "light");
    render(<Root />);
    // render() commits layout effects before it returns: this is the first frame the browser paints
    expect(root()).toHaveAttribute("data-mode", "light");
    expect(localStorage.getItem(MODE_KEY)).toBe("light");
    expect(document.documentElement).toHaveAttribute("data-kp-mode", "light");
  });

  it("is dark when nothing is kept, and keeps that", () => {
    render(<Root />);
    expect(root()).toHaveAttribute("data-mode", "dark");
    expect(localStorage.getItem(MODE_KEY)).toBe("dark");
  });

  it("lets a look asked for on the address win without keeping it", () => {
    localStorage.setItem(MODE_KEY, "dark");
    render(<Root look="light" />);
    expect(root()).toHaveAttribute("data-mode", "light");
    expect(localStorage.getItem(MODE_KEY)).toBe("dark");
  });

  it("reads the kept choice again when Back brings the page back from the browser's page cache", () => {
    localStorage.setItem(MODE_KEY, "dark");
    render(<Root />);
    // another screen chose light while this page waited in the cache
    localStorage.setItem(MODE_KEY, "light");
    act(() => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });
    expect(root()).toHaveAttribute("data-mode", "light");
  });

  it("leaves an address's look alone on Back", () => {
    render(<Root look="dark" />);
    localStorage.setItem(MODE_KEY, "light");
    act(() => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });
    expect(root()).toHaveAttribute("data-mode", "dark");
  });
});

describe("the root's own script, before React", () => {
  it("is in the server's HTML only: a screen first drawn in the browser leaves it out", () => {
    expect(renderToString(<KeptModeScript />)).toContain("<script>");
    const { container } = render(<KeptModeScript />);
    expect(container.querySelector("script")).toBeNull();
  });

  /** runs the script as the HTML parser would, with `el` as the script's parent */
  const run = (script: string, el: HTMLElement) => {
    const tag = document.createElement("script");
    el.appendChild(tag);
    Object.defineProperty(document, "currentScript", { configurable: true, get: () => tag });
    new Function(script)();
    Object.defineProperty(document, "currentScript", { configurable: true, get: () => null });
  };

  it("gives the server's dark root the kept light choice before the first paint", () => {
    document.documentElement.setAttribute("data-kp-mode", "light");
    const el = document.createElement("div");
    el.setAttribute("data-mode", "dark");
    run(shellModeScript(), el);
    expect(el).toHaveAttribute("data-mode", "light");
  });

  it("leaves a dark root dark for a dark choice, and lets the address's look win", () => {
    document.documentElement.setAttribute("data-kp-mode", "dark");
    const el = document.createElement("div");
    el.setAttribute("data-mode", "dark");
    run(shellModeScript(), el);
    expect(el).toHaveAttribute("data-mode", "dark");
    run(shellModeScript("light"), el);
    expect(el).toHaveAttribute("data-mode", "light");
  });
});
