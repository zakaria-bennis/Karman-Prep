import { afterEach, describe, expect, it, vi } from "vitest";
import { SITE_THEMES } from "@/lib/themes/palettes";
import { accountWindowLook, openAccountWindow } from "./accountWindow";

describe("the account window", () => {
  it.each(SITE_THEMES.map((t) => [t.id, t] as const))("is solid in %s", (_id, theme) => {
    const { elements } = accountWindowLook(theme);
    for (const style of Object.values(elements)) {
      expect(style.backgroundColor).toMatch(/^#[0-9a-f]{6}$/i);
      expect(style.opacity).toBe(1);
    }
  });
});

describe("opening it", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["dark", "observatory"],
    ["light", "ivory"],
  ])("wears the page's %s", (mode, id) => {
    vi.stubGlobal("document", {
      documentElement: { dataset: { theme: id }, classList: { contains: () => mode === "dark" } },
    });
    const openUserProfile = vi.fn();
    openAccountWindow({ openUserProfile });
    const canvas = SITE_THEMES.find((t) => t.id === id)!.canvas;
    expect(openUserProfile.mock.calls[0][0].appearance.variables.colorBackground).toBe(canvas);
  });
});
