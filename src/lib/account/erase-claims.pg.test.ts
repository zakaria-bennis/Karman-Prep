// Deleting a student who sent guarantee claims, on a real Postgres with every migration: the claims table has
// checks of its own (a refused claim must keep a reason), which no stand-in knows. Made-up rows.
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run erase-claims.pg
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { dropDatabase, makeWholeDatabase, psql } from "@/test/pg/whole-database";

const DB = `erase_claims_test_${process.pid}`;
const ID = "00000000-0000-4000-8000-000000000001";
const q = (sql: string) => psql(DB, sql);
const lit = (v: unknown) =>
  `'${(typeof v === "object" ? JSON.stringify(v) : String(v)).replaceAll("'", "''")}'`;

/** What erasePerson asks of the database, run as it is on the real one. */
function client() {
  const run = (sql: string) => {
    try {
      return { data: JSON.parse(q(sql) || "null") as unknown, error: null };
    } catch (e) {
      return { data: null, error: { message: (e as Error).message } };
    }
  };
  const from = (table: string) => {
    let what = "";
    const where = (col: string, v: string) => {
      const sql = what.startsWith("set ")
        ? `update public.${table} ${what} where ${col} = ${lit(v)}; select 'null';`
        : `select coalesce(json_agg(t), '[]') from (select ${what} from public.${table} where ${col} = ${lit(v)}) t;`;
      return {
        then: (ok: (r: unknown) => unknown) => Promise.resolve(run(sql)).then(ok),
        maybeSingle: async () => {
          const r = run(sql);
          return { ...r, data: (r.data as unknown[] | null)?.[0] ?? null };
        },
      };
    };
    const api = {
      select: (cols: string) => ((what = cols), api),
      update: (row: Record<string, unknown>) => {
        what = `set ${Object.entries(row)
          .map(([k, v]) => `${k} = ${v === null ? "null" : lit(v)}`)
          .join(", ")}`;
        return api;
      },
      eq: where,
    };
    return api;
  };
  const bucket = {
    list: async () => ({ data: [], error: null }),
    remove: async () => ({ error: null }),
  };
  return {
    from,
    storage: { from: () => bucket },
    rpc: async (fn: string, a: { p_user: string; p_check: boolean }) =>
      run(
        `do $$ begin perform public.${fn}(${lit(a.p_user)}, ${a.p_check}); end $$; select 'null';`
      ),
  };
}
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => client() }));
// who is told has tests of its own (deleted-told.test.ts)
vi.mock("./deleted-told", () => ({ whoToTell: async () => null, tellDeleted: async () => {} }));
vi.mock("@/lib/recordings/erase", () => ({ removeRecordings: async () => {} }));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({ users: { deleteUser: async () => {} } }),
}));
import { erasePerson } from "./erase";

noteSkippedPg("erase-claims.pg.test.ts");
describe.skipIf(!process.env.CATALOG_POOL_PG)("on a real Postgres", () => {
  beforeAll(() => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    makeWholeDatabase(DB);
    q(`insert into public.users (id, clerk_id, email, role)
         values ('${ID}', 'c_one', 'one@example.com', 'student');
       insert into public.guarantee_claims
         (student_clerk_id, plan_id, start_score, target, final_score, result, standing, status, remedy, reason, decided_at)
       values
         ('c_one', 'cohort', 1180, 1340, 1240, 'full', '{"behind":["1 week with no test"]}', 'refused', null, 'The name does not match.', now()),
         ('c_one', 'cohort', 1180, 1340, 1240, 'full', '{"behind":[]}', 'approved', 'refund', null, now());`);
  }, 180_000);
  afterAll(() => {
    vi.unstubAllEnvs();
    dropDatabase(DB);
  });

  it("the table refuses a refused claim with no reason", () => {
    expect(() => q("update public.guarantee_claims set reason = null;")).toThrow(
      /check constraint/
    );
  });

  it("goes through, a second time too, and leaves no words or counts about them", async () => {
    for (let press = 0; press < 2; press++)
      expect(await erasePerson(ID)).toEqual({ signInGone: true });
    expect(q("select status, reason, standing from public.guarantee_claims order by status;")).toBe(
      "approved|deleted|{}\nrefused|deleted|{}"
    );
    expect(q(`select erased_at is not null from public.users where id = '${ID}';`)).toBe("t");
  });
});
