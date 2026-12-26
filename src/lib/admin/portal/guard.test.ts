// Every admin page calls adminPage(): signed out goes to sign-in, anyone else goes to their portal.
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ who: "admin" as "admin" | "student" | "out" | "unread" }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("@/lib/auth/admin-guard", () => {
  class AdminRequiredError extends Error {}
  return {
    AdminRequiredError,
    requireAdmin: async () => {
      if (state.who === "unread") throw new Error("The account could not be read");
      if (state.who === "out") throw new AdminRequiredError("Not signed in");
      if (state.who !== "admin") throw new AdminRequiredError();
      return { clerkId: "c", userId: "u" };
    },
  };
});

import { adminPage } from "./guard";

beforeEach(() => {
  state.who = "admin";
});

describe("adminPage", () => {
  it("lets a real admin through", async () => {
    await expect(adminPage()).resolves.toEqual({ clerkId: "c", userId: "u" });
  });
  it("sends a student to their own portal", async () => {
    state.who = "student";
    await expect(adminPage()).rejects.toThrow("redirect:/dashboard/student");
  });
  it("says the page did not load when the role could not be read, never sending him away", async () => {
    state.who = "unread";
    await expect(adminPage()).rejects.toThrow("The account could not be read");
  });
  it("sends someone signed out to sign in", async () => {
    state.who = "out";
    await expect(adminPage()).rejects.toThrow("redirect:/auth/sign-in");
  });
});

describe("every admin page checks for itself (review finding S4)", () => {
  it("calls adminPage() first thing in every page under src/app/admin", async () => {
    const { readFileSync, readdirSync } = await import("node:fs");
    const pages = (readdirSync("src/app/admin", { recursive: true }) as string[])
      .filter((p) => p.endsWith("page.tsx"))
      .map((p) => `src/app/admin/${p}`);
    expect(pages.length).toBeGreaterThan(30);
    const missing = pages.filter((p: string) => {
      const src = readFileSync(p, "utf8");
      const body = src.slice(src.indexOf("export default async function"));
      // the first statement of the page's body is the check
      const first = body.slice(body.indexOf(") {") + 3).trimStart();
      return (
        !src.includes("export default async function") || !first.startsWith("await adminPage();")
      );
    });
    expect(missing).toEqual([]);
  });
});
