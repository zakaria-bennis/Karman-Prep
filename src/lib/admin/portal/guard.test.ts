// Every admin page calls adminPage(): signed out goes to sign-in, anyone else goes to their portal.
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ who: "admin" as "admin" | "student" | "out" }));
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
  it("sends someone signed out to sign in", async () => {
    state.who = "out";
    await expect(adminPage()).rejects.toThrow("redirect:/auth/sign-in");
  });
});
