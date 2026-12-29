// 20261228210000 on a real Postgres, over every migration: deleting a person can be finished by a second
// press, and a sample account linked to a real one through a code or a chat counts as linked. Made-up rows.
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run erase-again.pg
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { dropDatabase, makeWholeDatabase, psql } from "@/test/pg/whole-database";

noteSkippedPg("erase-again.pg.test.ts");
const DB = `erase_again_test_${process.pid}`;
const NAME = "20261228210000_erase_again_and_sample_links";
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const q = (sql: string) => psql(DB, sql);
const linked = (n: number) => q(`select public.page_studio_linked_to_real('${id(n)}');`);

describe.skipIf(!process.env.CATALOG_POOL_PG)("on a real Postgres", () => {
  beforeAll(() => {
    makeWholeDatabase(DB);
    q(`insert into public.users (id, clerk_id, email, role) values
      ('${id(1)}', 'c_one', 'one@example.com', 'student'),
      ('${id(2)}', 'dev_seed_student', 'two@example.com', 'student'),
      ('${id(3)}', 'c_tutor', 'three@example.com', 'tutor'),
      ('${id(4)}', 'dev_seed_other', 'four@example.com', 'student'),
      ('${id(5)}', 'dev_seed_tutor', 'five@example.com', 'tutor');`);
  }, 120_000);
  afterAll(() => void dropDatabase(DB));

  it("a second press takes what was added since, and keeps the first day", () => {
    q(`select public.erase_person('${id(1)}');
       update public.users set erased_at = '2026-12-01T00:00:00Z' where id = '${id(1)}';
       insert into public.calendar_feed_tokens (user_id, token) values ('${id(1)}', repeat('a', 43));
       update public.users set first_name = 'Back' where id = '${id(1)}';
       select public.erase_person('${id(1)}');`);
    expect(q("select count(*) from public.calendar_feed_tokens;")).toBe("0");
    expect(
      q(`select first_name is null, erased_at = '2026-12-01T00:00:00Z', email
         from public.users where id = '${id(1)}';`)
    ).toBe(`t|t|deleted-${id(1)}@deleted.invalid`);
  });

  it("a sample is linked by an outside tutor's code, from either side, and by a chat", () => {
    expect([linked(2), linked(4), linked(5)]).toEqual(["f", "f", "f"]);
    q(`insert into public.tutor_affiliates (id, tutor_user_id) values ('${id(6)}', '${id(3)}');
       insert into public.tutor_affiliate_codes (id, affiliate_id, code) values ('${id(7)}', '${id(6)}', 'ABCD-EFGH');
       insert into public.tutor_affiliate_redemptions (affiliate_id, code_id, student_user_id)
         values ('${id(6)}', '${id(7)}', '${id(2)}');`);
    expect([linked(2), linked(4)]).toEqual(["t", "f"]);
    q(`insert into public.direct_messages (sender_id, recipient_id, content)
         values ('${id(3)}', '${id(4)}', 'hello'), ('${id(5)}', '${id(4)}', 'hello');`);
    // two samples talking to each other are not a link
    expect([linked(4), linked(5)]).toEqual(["t", "f"]);
  });

  it("only the server may call them, and it goes on and comes back twice", () => {
    const up = readFileSync(`supabase/migrations/${NAME}.sql`, "utf8");
    const down = readFileSync(`supabase/rollbacks/${NAME}.down.sql`, "utf8");
    for (const sql of [up, down, down, up]) q(sql);
    for (const f of ["erase_person(uuid, boolean)", "page_studio_linked_to_real(uuid)"])
      expect(
        q(`select has_function_privilege('anon', 'public.${f}', 'execute'),
             has_function_privilege('authenticated', 'public.${f}', 'execute'),
             has_function_privilege('service_role', 'public.${f}', 'execute');`)
      ).toBe("f|f|t");
  });
});
