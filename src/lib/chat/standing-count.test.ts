// Rejected messages counted at one moment: each is a strike of its own. In-memory database, made-up ids.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => t.client }));
import { applyConsequence, getStanding } from "./standing";

const tables: Record<string, Record<string, unknown>[]> = {};
beforeEach(() => {
  tables.chat_standing = [
    { user_id: "u1", integrity_strikes: 0, paused_at: null, paused_reason: null },
  ];
  t.client = memorySupabase(tables, { latencyMs: 1 }).client;
});

it("two at once: one warning, one pause", async () => {
  const both = await Promise.all([1, 2].map(() => applyConsequence("u1", { kind: "strike" })));
  expect(both).toContainEqual({ warned: true, paused: false });
  expect(both).toContainEqual({ warned: false, paused: true });
  expect(await getStanding("u1")).toMatchObject({
    strikes: 2,
    paused: true,
    reason: "integrity",
  });
});

it("a strike beside a pause loses neither, and the pause keeps its reason", async () => {
  await Promise.all([
    applyConsequence("u1", { kind: "pause", reason: "content" }),
    applyConsequence("u1", { kind: "strike" }),
  ]);
  expect(tables.chat_standing[0]).toMatchObject({ integrity_strikes: 1, paused_reason: "content" });
  expect(tables.chat_standing[0].paused_at).toBeTruthy();
});

it("a first strike makes the student's row, and touches nobody else's", async () => {
  expect(await applyConsequence("u2", { kind: "strike" })).toEqual({ warned: true, paused: false });
  expect(tables.chat_standing).toHaveLength(2);
  expect(tables.chat_standing[0].integrity_strikes).toBe(0);
});
