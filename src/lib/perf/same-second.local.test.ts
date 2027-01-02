// Twenty people, or one person twenty times, in the same second: a code's last use, a live event's last spot, one
// answer's points, coins, a payment message that comes twice. The site's own code against the LOCAL database;
// what it writes it takes out again. Runs only when LOAD_LOCAL=1 and the Supabase URL is this machine's own:
//   LOAD_LOCAL=1 NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SERVICE_ROLE_KEY=... \
//     npx vitest run same-second.local
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { hashCode, normalizeCode, redeemAccessCode } from "@/lib/access-codes/redeem";
import { accessCodeDeps } from "@/lib/access-codes/server";
import { bankCoins } from "@/lib/play/server/coins";
import { awardPoints } from "@/lib/quiz/points";
import { untypedAdmin } from "@/lib/school/db";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const local = process.env.LOAD_LOCAL === "1" && /^http:\/\/(127\.0\.0\.1|localhost):/.test(url);
const MANY = 20;
const all = <T>(what: (n: number) => Promise<T>) =>
  Promise.all(Array.from({ length: MANY }, (_, n) => what(n)));
const must = async <T>(
  ask: PromiseLike<{ data: T; error: { message: string } | null }>
): Promise<T> => {
  const { data, error } = await ask;
  if (error) throw new Error(error.message);
  return data;
};

describe.runIf(local)("in the same second", () => {
  // made only when the tests run: a skipped file has no database
  let db: ReturnType<typeof untypedAdmin>;
  beforeAll(() => {
    db = untypedAdmin();
  });
  const undo: (() => PromiseLike<unknown>)[] = [];
  afterAll(async () => {
    for (const step of undo.reverse()) await step();
  });
  const mark = `same-second-${randomUUID()}`;

  it("a code with one use left opens the plan for one of twenty", async () => {
    for (let round = 0; round < 5; round++) {
      const code = normalizeCode(`T${randomUUID()}`);
      const made = await must(
        db
          .from("access_codes")
          .insert({
            code_hash: await hashCode(code),
            plan_id: "pro",
            label: mark,
            max_uses: 1,
            grant_days: 7,
          })
          .select("id")
          .single()
      );
      const id = (made as { id: string }).id;
      undo.push(() => db.from("access_codes").delete().eq("id", id));
      undo.push(() => db.from("plan_grants").delete().eq("source_ref", `code:${id}`));
      const said = await all((n) =>
        redeemAccessCode(accessCodeDeps(), { userId: `${mark}-${round}-${n}`, code })
      );
      const holds = await must(
        db
          .from("plan_grants")
          .select("user_id")
          .eq("source_ref", `code:${id}`)
          .is("revoked_at", null)
      );
      expect([said.filter((s) => s.ok).length, (holds as unknown[]).length]).toEqual([1, 1]);
    }
  });

  it("an answer's points and a set's coins are given once", async () => {
    const student = `${mark}-student`;
    undo.push(() => db.from("student_point_awards").delete().eq("student_id", student));
    undo.push(() => db.from("student_coin_awards").delete().eq("student_id", student));
    const points = await all(() => awardPoints(`${mark}:q1`, student, 10, null));
    expect(points.filter(Boolean)).toEqual([10]);
    const earned = { total: 40, lines: [], multiplier: 1 };
    const banked = await all(() => bankCoins(student, `${mark}:set`, "skill-set", earned));
    expect(banked.filter(Boolean)).toHaveLength(1);
    const coins = await must(
      db.from("student_coin_awards").select("coins").eq("student_id", student)
    );
    expect(coins).toEqual([{ coins: 40 }]);
  });

  it("the last spot of a live event goes to one of twenty", async () => {
    const people = (await must(db.from("users").select("id").limit(MANY))) as { id: string }[];
    const event = (await must(
      db
        .from("live_events")
        .insert({
          kind: "workshop",
          title: mark,
          starts_at: new Date(Date.now() + 3_600_000).toISOString(),
          ends_at: new Date(Date.now() + 7_200_000).toISOString(),
          capacity: 1,
        })
        .select("id")
        .single()
    )) as { id: string };
    undo.push(() => db.from("live_events").delete().eq("id", event.id));
    const said = await all((n) =>
      must(db.rpc("live_event_save_spot", { p_event: event.id, p_user: people[n]!.id }))
    );
    expect(said.filter((s) => s === "saved")).toHaveLength(1);
    expect(said.filter((s) => s === "full")).toHaveLength(MANY - 1);
  });

  it("a payment message that comes twenty times is taken up once", async () => {
    undo.push(() => db.from("webhook_events").delete().eq("external_event_id", mark));
    const said = await all(async () =>
      db
        .from("webhook_events")
        .insert({ source: "stripe", external_event_id: mark, event_type: "x", raw_payload: {} })
    );
    expect(said.filter((s) => !s.error)).toHaveLength(1);
    expect(new Set(said.map((s) => s.error?.code))).toEqual(new Set([undefined, "23505"]));
  });
});
