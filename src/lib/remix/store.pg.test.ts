// The day's limits against a real database (skipped where there is none): run with
// REMIX_PG_URL and REMIX_PG_KEY set to a local Supabase that holds the migration.
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => ({}) }));
import { remixStore } from "./store";

const url = process.env.REMIX_PG_URL;
const key = process.env.REMIX_PG_KEY;
const AIM = { slip: null, level: 0 } as const;
const NOW = new Date("2031-05-05T18:00:00Z");
const SOURCE = { id: "33333333-3333-4333-8333-333333333333", skill72: "m-linear-functions" };

describe.skipIf(!url || !key)("the day's limits", () => {
  const db = createClient(url ?? "http://none", key ?? "none");
  const store = remixStore(db);
  afterAll(async () => {
    await db.from("question_remixes").delete().eq("source_question_id", SOURCE.id);
  });
  const most = { student: 2, failed: 3, everyone: 100 };

  it("a burst never passes the student's own limit", async () => {
    const got = await Promise.all(
      Array.from({ length: 6 }, () => store.take("remix-burst", SOURCE, AIM, most, NOW))
    );
    expect(got.filter(Boolean)).toHaveLength(2);
  });
  it("one that failed is not theirs, up to three a day", async () => {
    for (let i = 0; i < 3; i++) {
      const id = await store.take("remix-fails", SOURCE, AIM, most, NOW);
      expect(id).not.toBeNull();
      await store.fail(id!);
    }
    expect(await store.take("remix-fails", SOURCE, AIM, most, NOW)).toBeNull();
  });
  it("everyone's together have a top as well", async () => {
    const { count } = await db
      .from("question_remixes")
      .select("id", { count: "exact", head: true })
      .eq("day", "2031-05-05");
    const top = { ...most, everyone: count! + 1 };
    expect(await store.take("remix-a", SOURCE, AIM, top, NOW)).not.toBeNull();
    expect(await store.take("remix-b", SOURCE, AIM, top, NOW)).toBeNull();
  });
});
