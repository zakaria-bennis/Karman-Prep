// Every change to the database can be taken back with a file of its own (supabase/rollbacks), named after it.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const SUPABASE = join(process.cwd(), "supabase");
/** Older ones say how in their own first lines. */
const SINCE = "20270101";

it("each migration since 2027 has its undo file", () => {
  const without = readdirSync(join(SUPABASE, "migrations"))
    .filter((f) => f.endsWith(".sql") && f >= SINCE)
    .filter((f) => !existsSync(join(SUPABASE, "rollbacks", f.replace(/\.sql$/, ".down.sql"))));
  expect(without).toEqual([]);
});
