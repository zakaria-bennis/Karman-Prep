// A request on a form never takes the place of an earlier one from the same address.
import { expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));

import { EARLIER_KEPT, earlierOf, keepLead } from "./keep-lead";

const lead = (name: string, plan = "10 sessions") => ({
  email: "dana@example.org",
  source: "private",
  name,
  details: { plan },
});
const store = () => {
  const db = memorySupabase({ marketing_leads: [] });
  return { tables: db.tables, client: db.client as unknown as SupabaseClient };
};
type Kept = { name: string; details: Record<string, unknown> };

it("keeps what was there, with who sent it", async () => {
  const db = store();
  const row = () => db.tables.marketing_leads[0] as unknown as Kept;
  await keepLead(db.client, lead("Dana"));
  expect(row().details).toEqual({ plan: "10 sessions" });
  // pressed twice: one request
  await keepLead(db.client, lead("Dana"));
  expect(earlierOf(row().details)).toEqual([]);
  await keepLead(db.client, lead("Someone else", "20 sessions"));
  expect(db.tables.marketing_leads).toHaveLength(1);
  expect(row()).toMatchObject({ name: "Someone else", details: { plan: "20 sessions" } });
  expect(earlierOf(row().details)).toMatchObject([
    { name: "Dana", details: { plan: "10 sessions" } },
  ]);
});

it("keeps the first request however many follow", async () => {
  const db = store();
  await keepLead(db.client, lead("Dana"));
  for (let i = 0; i < EARLIER_KEPT + 5; i++) await keepLead(db.client, lead(`N${i}`));
  const earlier = earlierOf((db.tables.marketing_leads[0] as unknown as Kept).details);
  expect(earlier).toHaveLength(EARLIER_KEPT);
  expect(earlier[0].name).toBe("Dana");
  expect(earlier.at(-1)?.name).toBe(`N${EARLIER_KEPT + 3}`);
});
