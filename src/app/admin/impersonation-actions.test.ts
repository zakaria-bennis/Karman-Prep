// Viewing the site as someone is recorded: who viewed whom, and when (review finding P7). It does
// not start unless the record is written; stopping always goes ahead.
import { beforeEach, describe, expect, it, vi } from "vitest";

const s = vi.hoisted(() => ({
  inserts: [] as Array<{ table: string; row: Record<string, unknown> }>,
  insertFails: false,
  role: "admin",
  cookies: new Map<string, string>(),
  target: "student",
  schools: [] as Array<{ closed_at: string | null }>,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (s.cookies.has(k) ? { value: s.cookies.get(k) } : undefined),
    set: (k: string, v: string) => s.cookies.set(k, v),
    delete: (k: string) => s.cookies.delete(k),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "admin_clerk" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  fetchUserRole: async () => s.role,
  IMPERSONATE_COOKIE: "kp-as-role",
  IMPERSONATE_USER_COOKIE: "kp-as-user",
}));
const client = vi.hoisted(() => ({ make: null as null | (() => unknown) }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => client.make!() }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => client.make!(),
}));
client.make = () => ({
  from: (table: string) => {
    const chain: Record<string, unknown> = {};
    for (const k of ["select", "eq", "in", "order", "range"]) chain[k] = () => chain;
    if (table === "school_members")
      chain.data = s.schools.map((school) => ({
        user_id: "11111111-1111-4111-8111-111111111111",
        role: "admin",
        school,
      }));
    chain.maybeSingle = async () =>
      table === "users"
        ? { data: { id: "11111111-1111-4111-8111-111111111111", role: s.target }, error: null }
        : { data: null, error: null };
    chain.insert = async (row: Record<string, unknown>) => {
      s.inserts.push({ table, row });
      return { error: s.insertFails ? { message: "down" } : null };
    };
    return chain;
  },
});

import {
  actionClearImpersonation,
  actionImpersonateUser,
  actionSetImpersonation,
} from "./impersonation-actions";

const TARGET = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  s.inserts = [];
  s.insertFails = false;
  s.role = "admin";
  s.cookies.clear();
  s.target = "student";
  s.schools = [];
});

describe("where it lands", () => {
  it.each(["tutor", "student", "parent"])(
    "a school's own people (%s) land in the school's portal",
    async (role) => {
      s.target = role;
      s.schools = [{ closed_at: "2026-01-01" }, { closed_at: null }];
      await expect(actionImpersonateUser(TARGET)).rejects.toThrow("redirect:/school");
      expect(s.cookies.get("kp-as-user")).toBe("11111111-1111-4111-8111-111111111111");
    }
  );
  it("a parent at no school lands on the parent portal", async () => {
    s.target = "parent";
    await expect(actionImpersonateUser(TARGET)).rejects.toThrow("redirect:/dashboard/parent");
  });
  it("a tutor of ours, and one whose school is closed, land where they did", async () => {
    s.target = "tutor";
    await expect(actionImpersonateUser(TARGET)).rejects.toThrow("redirect:/tutor");
    s.schools = [{ closed_at: "2026-01-01" }];
    await expect(actionImpersonateUser(TARGET)).rejects.toThrow("redirect:/tutor");
  });
});

describe("view as is recorded", () => {
  it("records who started viewing whom", async () => {
    await expect(actionImpersonateUser(TARGET)).rejects.toThrow("redirect:/dashboard/student");
    expect(s.inserts).toEqual([
      {
        table: "admin_view_as_log",
        row: {
          admin_user_id: "11111111-1111-4111-8111-111111111111",
          target_user_id: "11111111-1111-4111-8111-111111111111",
          target_role: "student",
          event: "start",
        },
      },
    ]);
    expect(s.cookies.get("kp-as-user")).toBe("11111111-1111-4111-8111-111111111111");
  });
  it("does not start when the record cannot be written", async () => {
    s.insertFails = true;
    await expect(actionImpersonateUser(TARGET)).rejects.toThrow("could not be recorded");
    await expect(actionSetImpersonation("parent")).rejects.toThrow("could not be recorded");
    expect(s.cookies.size).toBe(0);
  });
  it("records the stop, and stops even when the record fails", async () => {
    s.cookies.set("kp-as-user", TARGET);
    s.cookies.set("kp-as-role", "student");
    s.insertFails = true;
    await expect(actionClearImpersonation()).rejects.toThrow("redirect:/admin/people");
    expect(s.inserts[0]?.row).toMatchObject({ event: "stop", target_user_id: TARGET });
    expect(s.cookies.size).toBe(0);
  });
  it("goes back to where it was started: the person, or Settings for a role", async () => {
    s.cookies.set("kp-as-user", TARGET);
    s.cookies.set("kp-as-role", "student");
    await expect(actionClearImpersonation()).rejects.toThrow(`redirect:/admin/people/${TARGET}`);
    s.cookies.set("kp-as-role", "student");
    await expect(actionClearImpersonation()).rejects.toThrow("redirect:/admin/settings#view-as");
  });
});

describe("only the real admin stops viewing as someone", () => {
  it("refuses anyone else, and leaves the cookies and the record alone", async () => {
    s.cookies.set("kp-as-user", TARGET);
    s.cookies.set("kp-as-role", "student");
    s.role = "student";
    await expect(actionClearImpersonation()).rejects.toThrow("Admin role required");
    expect(s.cookies.size).toBe(2);
    expect(s.inserts).toEqual([]);
  });
});
