// Two people of one family paying for the same hours in the same second. Stripe and the database are small fakes.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  sessions: {} as Record<string, { customer: string; status: string; student: string }>,
  grants: [] as string[],
  expire: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => {
  const shown = (id: string) => ({
    id,
    mode: "payment",
    status: t.sessions[id].status,
    metadata: { userId: t.sessions[id].student, planId: "private-10" },
  });
  return {
    findCustomer: async (id: string) => ({ id: `cus_${id}` }),
    stripe: {
      checkout: {
        sessions: {
          list: async ({ customer }: { customer: string }) => ({
            data: Object.keys(t.sessions)
              .filter((id) => t.sessions[id].customer === customer)
              .map(shown),
          }),
          retrieve: async (id: string) => shown(id),
          expire: t.expire,
        },
      },
    },
  };
});
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: (table: string) => ({
      select: () => ({
        eq: (_: string, value: string) =>
          table === "parent_student_links"
            ? {
                data: [{ parent: { clerk_id: "mom" } }, { parent: { clerk_id: "dad" } }],
                error: null,
              }
            : { limit: () => ({ data: t.grants.filter((g) => g === value), error: null }) },
      }),
    }),
  }),
}));

import { closeOthersHours } from "./family-hours";

beforeEach(() => {
  t.grants = [];
  t.sessions = {
    mine: { customer: "cus_mom", status: "open", student: "kid" },
    kids: { customer: "cus_kid", status: "open", student: "kid" },
    dads: { customer: "cus_dad", status: "open", student: "kid" },
    sister: { customer: "cus_dad", status: "open", student: "sister" },
  };
  t.expire.mockReset().mockImplementation(async (id: string) => {
    if (t.sessions[id].status !== "open") throw new Error("made up");
    t.sessions[id].status = "expired";
    return { status: "expired" };
  });
});
const now = () => Object.fromEntries(Object.entries(t.sessions).map(([k, s]) => [k, s.status]));

it("closes the same student's hours on everyone else's page, and nothing more", async () => {
  expect(await closeOthersHours("kid", "mom")).toBe(true);
  expect(now()).toEqual({ mine: "open", kids: "expired", dads: "expired", sister: "open" });
});

it("stops when another was paid in the same moment, and goes on once that one is written", async () => {
  t.sessions.kids.status = "complete";
  expect(await closeOthersHours("kid", "mom")).toBe(false);
  t.grants = ["kids"];
  expect(await closeOthersHours("kid", "mom")).toBe(true);
  // paid between the reading and the closing
  t.sessions.dads.status = "open";
  t.expire.mockImplementation(async (id: string) => {
    t.sessions[id].status = "complete";
    throw new Error("made up");
  });
  expect(await closeOthersHours("kid", "mom")).toBe(false);
});

it("pressed by two at once, at most one goes on", async () => {
  const both = await Promise.all([closeOthersHours("kid", "mom"), closeOthersHours("kid", "kid")]);
  const open = ["mine", "kids"].filter((id) => t.sessions[id].status === "open");
  expect(both.filter(Boolean).length === 0 || open.length <= 1).toBe(true);
  expect(open.length).toBeLessThanOrEqual(1);
});
