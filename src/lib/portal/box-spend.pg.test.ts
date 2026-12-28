// The mystery box on a real Postgres: actionOpenBox (reward-actions.ts) against the database's own
// portal_spend (supabase/migrations/20261122040100_portal_spend.sql) and portal_rewards
// (20261121200000). Every box is opened until all 100 things are won, more than once: each prize is
// new and kept in the student's row, each box takes its price exactly once, a thing already won is
// refused with nothing taken, and after the last one no more coins can be spent on a box.
//
// Runs only when CATALOG_POOL_PG names a Postgres it may create a throwaway database on, as psql
// arguments (as catalog-pool-rows.pg.test.ts):
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run box-spend.pg
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { BOX_PRICE } from "@/app/dashboard/student/_portal/rewardsData";
import { ACCESSORY_COUNT } from "./box-prize";

const target = process.env.CATALOG_POOL_PG;
noteSkippedPg("box-spend.pg.test.ts");
const ROOT = path.resolve(__dirname, "../../..");
const DATABASE = `box_spend_test_${process.pid}`;
const work = target ? mkdtempSync(path.join(tmpdir(), "box-spend-")) : "";
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");

function psql(database: string, sql: string) {
  const file = path.join(work, "run.sql");
  writeFileSync(file, sql);
  const args = [...target!.split(/\s+/).filter(Boolean), "-d", database, "-X", "-q", "-At"];
  const run = spawnSync("psql", [...args, "-v", "ON_ERROR_STOP=1", "-f", file], {
    encoding: "utf8",
    maxBuffer: 1 << 26,
  });
  if (run.status !== 0) throw new Error(run.stderr || `psql failed (${run.status})`);
  return run.stdout.trim();
}
const lit = (v: unknown) => (v === null ? "null" : `'${String(v).replace(/'/g, "''")}'`);

// what the two migrations stand on: Supabase's roles and auth.jwt(), the tables coins are counted
// from (only the columns portal_spend reads), and the old box's function
const SETUP = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
create schema if not exists auth;
create or replace function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
create table public.student_point_awards (student_id text, points integer);
create table public.student_coin_awards (student_id text, coins integer);
create table public.exam_sittings (student_id text, coins integer);
create table public.student_reward_boxes (student_id text, cost integer, bonus integer);
-- the old Daily 10 box, which the migration retires
create function public.open_reward_box(text, uuid, integer, text[], integer) returns jsonb
  language sql as $$ select '{}'::jsonb $$;
`;

const STUDENT = "user_box";
const m = vi.hoisted(() => ({ calls: 0 }));

vi.mock("server-only", () => ({}));
// what a switch of character reads (the whole portal) has its own test: switch-character.test.ts
vi.mock("./switch-character", () => ({ characterIsUnlocked: async () => false }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "user_box" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (id: string) => ({ clerkId: id, isImpersonating: false }),
  fetchUserRole: async () => "student",
}));
// the two things the action asks of the database, answered by the real one
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      let student = "";
      const q = {
        select: () => q,
        eq: (_column: string, value: string) => ((student = value), q),
        maybeSingle: async () => {
          const row = psql(
            DATABASE,
            `select coalesce((select to_jsonb(r) from public.${table} r
               where student_id = ${lit(student)}), 'null'::jsonb);`
          );
          return { data: JSON.parse(row) as unknown, error: null };
        },
      };
      return q;
    },
    rpc: async (name: string, a: Record<string, string | number | null>) => {
      m.calls++;
      const out = psql(
        DATABASE,
        `select public.${name}(${lit(a.p_student)}, ${Number(a.p_price)}, ${lit(a.p_add_owned)},
           ${lit(a.p_pass)}, ${a.p_pass_max === null ? "null" : Number(a.p_pass_max)});`
      );
      return { data: JSON.parse(out) as unknown, error: null };
    },
  }),
}));

import { actionOpenBox } from "./reward-actions";

const row = () =>
  JSON.parse(
    psql(
      DATABASE,
      `select to_jsonb(r) from public.portal_rewards r where student_id = ${lit(STUDENT)};`
    )
  ) as { spent: number; owned: string[] };
/** A student with nothing won and `coins` earned. */
const fresh = (coins: number) =>
  psql(
    DATABASE,
    `delete from public.portal_rewards; delete from public.student_point_awards;
     insert into public.student_point_awards values (${lit(STUDENT)}, ${coins});`
  );

describe.skipIf(!target)("the mystery box on Postgres", () => {
  beforeAll(() => {
    psql("postgres", `drop database if exists ${DATABASE}; create database ${DATABASE};`);
    psql(DATABASE, SETUP);
    psql(DATABASE, read("supabase/migrations/20261121200000_portal_rewards.sql"));
    psql(DATABASE, read("supabase/migrations/20261122040100_portal_spend.sql"));
  });
  afterAll(() => {
    if (target) psql("postgres", `drop database if exists ${DATABASE};`);
  });

  it("gives all 100 things, each once, kept in the student's row, three times over", async () => {
    const orders: string[] = [];
    for (let run = 0; run < 3; run++) {
      const earned = BOX_PRICE * ACCESSORY_COUNT + 90;
      fresh(earned);
      const won: string[] = [];
      for (let n = 1; n <= ACCESSORY_COUNT; n++) {
        const r = await actionOpenBox();
        if (!r.ok) throw new Error(`run ${run}, box ${n}: ${r.error}`);
        expect(won).not.toContain(r.prizeId);
        won.push(r.prizeId);
        expect(r.coins).toBe(earned - n * BOX_PRICE);
      }
      // what the database holds is what the boxes gave, in the order they gave it
      expect(row()).toMatchObject({ owned: won, spent: BOX_PRICE * ACCESSORY_COUNT });
      expect(new Set(won).size).toBe(ACCESSORY_COUNT);
      orders.push(won.join(","));

      // nothing left: said so, and not a coin more is taken
      const before = m.calls;
      expect(await actionOpenBox()).toEqual({
        ok: false,
        error: "Every box has been opened.",
        owned: won,
      });
      expect(m.calls).toBe(before);
      expect(row().spent).toBe(BOX_PRICE * ACCESSORY_COUNT);
    }
    // chance: no two of the three runs gave the things in the same order
    expect(new Set(orders).size).toBe(3);
  }, 300_000);

  it("the database refuses a thing already won, and takes nothing for it", () => {
    fresh(BOX_PRICE * 3);
    const spend = (id: string) =>
      JSON.parse(
        psql(DATABASE, `select public.portal_spend(${lit(STUDENT)}, ${BOX_PRICE}, ${lit(id)});`)
      ) as { ok: boolean; error?: string; coins?: number; owned?: string[] };
    expect(spend("48")).toMatchObject({ ok: true, coins: BOX_PRICE * 2, owned: ["48"] });
    expect(spend("48")).toEqual({ ok: false, error: "owned", owned: ["48"] });
    expect(row()).toMatchObject({ owned: ["48"], spent: BOX_PRICE });
  });

  it("opens no box the student cannot pay for", async () => {
    fresh(BOX_PRICE - 1);
    expect(await actionOpenBox()).toMatchObject({ ok: false, error: "Not enough coins yet." });
    expect(row()).toMatchObject({ owned: [], spent: 0 });
  });
});
