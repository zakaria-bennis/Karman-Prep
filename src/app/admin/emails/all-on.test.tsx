// @vitest-environment jsdom
// Every email on with one press: it asks once, turns on only what was off, and a refusal turns nothing.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  client: null as unknown,
  admin: true,
  log: vi.fn(async () => true),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }), usePathname: () => "" }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));
vi.mock("@/lib/admin/portal/db", () => ({ adb: () => h.client }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => h.client }));
vi.mock("@/lib/admin/portal/activity", () => ({ logAdmin: h.log }));
vi.mock("./actions", () => ({ seeEmail: vi.fn(), sendMeEmail: vi.fn(), switchEmail: vi.fn() }));
vi.mock("@/lib/auth/admin-guard", () => {
  class AdminRequiredError extends Error {}
  return {
    AdminRequiredError,
    requireAdmin: async () => {
      if (!h.admin) throw new AdminRequiredError();
      return { userId: "admin" };
    },
  };
});
import { MAIL_IDS } from "@/lib/mail/switches";
import { TIMED_IDS } from "@/lib/mail/timed";
import { turnAllOn } from "./all-on-action";
import Emails from "./Emails";

const BEGAN = "2026-12-30T00:00:00.000Z";
type Row = { mail: string; is_on: boolean; changed_at: string };
const kept = async () =>
  (
    await (h.client as { from(t: string): { select(c: string): Promise<{ data: Row[] }> } })
      .from("mail_switches")
      .select("mail, is_on, changed_at")
  ).data;

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  h.admin = true;
  h.client = memorySupabase({
    mail_switches: [
      { id: 1, mail: "student/homework", is_on: true, changed_at: BEGAN },
      { id: 2, mail: "parent/week", is_on: false, changed_at: BEGAN },
    ],
  }).client;
});

it("turns on all that were off, and one already on keeps the day it began", async () => {
  expect(await turnAllOn()).toEqual({ ok: true });
  const on = (await kept()).filter((r) => r.is_on);
  expect(new Set(on.map((r) => r.mail))).toEqual(new Set([...MAIL_IDS, ...TIMED_IDS]));
  expect(on.find((r) => r.mail === "student/homework")!.changed_at).toBe(BEGAN);
  expect(on.find((r) => r.mail === "parent/week")!.changed_at).not.toBe(BEGAN);
  expect(h.log).toHaveBeenCalledTimes(1);
});

it("is the admin's alone", async () => {
  h.admin = false;
  expect(await turnAllOn()).toEqual({ ok: false, error: "Only admins can do this." });
  expect((await kept()).filter((r) => r.is_on)).toHaveLength(1);
});

const draw = () =>
  render(
    <Emails
      to="student"
      groups={[
        {
          to: "student",
          name: "Study",
          emails: [
            { id: "student/homework", when: "A", subject: "a", on: true, held: false },
            { id: "student/week", when: "B", subject: "b", on: false, held: true },
          ],
        },
        {
          to: "parent",
          name: "Study",
          emails: [{ id: "parent/week", when: "C", subject: "c", on: false, held: false }],
        },
      ]}
      timed={[]}
    />
  );

it("asks once, says how many, and then every switch is on", async () => {
  draw();
  expect(screen.getByText("1 of 2 on")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Turn on every email" }));
  expect(screen.getByText("Turn on 2 emails?")).toBeTruthy();
  expect((await kept()).filter((r) => r.is_on)).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Turn them all on" }));
  await waitFor(() => expect(screen.getByRole("switch", { name: "B: b" })).toBeChecked());
  await waitFor(async () =>
    expect((await kept()).filter((r) => r.is_on)).toHaveLength(MAIL_IDS.length + TIMED_IDS.length)
  );
  expect(screen.queryByRole("button", { name: "Turn on every email" })).toBeNull();
});

it("puts the switches back when it is refused", async () => {
  h.admin = false;
  draw();
  fireEvent.click(screen.getByRole("button", { name: "Turn on every email" }));
  fireEvent.click(screen.getByRole("button", { name: "Turn them all on" }));
  expect(await screen.findByText("Only admins can do this.")).toBeTruthy();
  expect(screen.getByRole("switch", { name: "B: b" })).not.toBeChecked();
  expect(screen.getByRole("switch", { name: "A: a" })).toBeChecked();
});
