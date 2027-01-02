// Who taught a workshop can be put right after it, so they are paid, until it is found
// held. Invented rows.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("@/lib/reserve/notify", () => ({ later: vi.fn() }));
vi.mock("@/lib/workshops/called-off", () => ({ tellCalledOff: vi.fn() }));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({ clerkId: "admin", userId: "a1" }),
}));

import { payWorkshops, unpaidWorkshops } from "@/lib/tutor-pay/workshops";
import { saveWorkshop } from "./actions";

const W = "00000000-0000-4000-8000-0000000000f1";
const [T1, T2] = [1, 2].map((n) => `00000000-0000-4000-8000-00000000000${n}`);
const at = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
let tables: Record<string, Record<string, unknown>[]>;
beforeEach(() => {
  const tutor = { role: "tutor", hourly_rate: 40, erased_at: null };
  tables = {
    live_events: [
      {
        ...{ id: W, kind: "workshop", title: "Grammar", host_user_id: null, join_url: null },
        ...{ starts_at: at(-3), ends_at: at(-2), cancelled_at: null },
      },
    ],
    users: [
      { ...tutor, id: T1, first_name: "Ana" },
      { ...tutor, id: T2, first_name: "Ben" },
    ],
    tutor_pay_settings: [{ id: true, classes_from: at(-72) }],
  };
  h.client = memorySupabase(tables).client;
});
const set = (hostId: string | null) =>
  saveWorkshop({ which: { id: W }, title: "Grammar", hostId, joinUrl: "" });

it("one that ended with nobody, then the wrong one, is paid to who taught it, and then it stays", async () => {
  expect(await unpaidWorkshops(at(-99))).toMatchObject([
    { why: "Nobody was set to lead it", href: `/admin/workshops?open=${W}` },
  ]);
  expect(await set(T1)).toMatchObject({ ok: true });
  expect(await set(T2)).toMatchObject({ ok: true });
  const { starts_at, ends_at } = tables.live_events[0];
  tables.workshop_held = [{ event_id: W, led_by_user_id: T2, starts_at, ends_at }];
  expect(await payWorkshops([W])).toBe(1);
  expect(tables.sessions).toMatchObject([{ tutor_id: T2, payout_amount: 40 }]);
  for (const other of [T1, null])
    expect(await set(other)).toEqual({
      ok: false,
      error: "Its tutor said it was held, so who taught it can't change.",
    });
  expect(tables.live_events[0].host_user_id).toBe(T2);
  // the rest of it can still be saved
  expect(await set(T2)).toMatchObject({ ok: true });
});
