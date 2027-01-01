#!/usr/bin/env -S npx tsx
// Before and after going back to the code from before 2027-01-01: the quizzes begun since keep a short card for each
// question, which that code cannot read. This gives them whole copies again (src/lib/assembler/whole-sets.ts).
//
//   npx tsx scripts/maintenance/whole-sets.ts            counts them and says how much room they take
//   npx tsx scripts/maintenance/whole-sets.ts --write    does it: on the live database on the founder's word only
//
// Run it with --write, publish the older code, and run it once more for the sets begun in between. Only then undo the
// database change (supabase/rollbacks/20270101010000_question_past.down.sql): it is what knows the words.
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Can be run twice, and stopped at any time.
import { createClient } from "@supabase/supabase-js";
import { makeSetsWhole } from "@/lib/assembler/whole-sets";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const flags = process.argv.slice(2);
if (!url || !key || flags.some((f) => f !== "--write")) {
  console.error(
    "usage: NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... whole-sets.ts [--write]"
  );
  process.exit(2);
}
const write = flags.includes("--write");

async function main() {
  const t = await makeSetsWhole(createClient(url!, key!, { auth: { persistSession: false } }), {
    write,
  });
  console.log(`${new URL(url!).host}: ${t.found} sets keep cards.`);
  console.log(
    `Whole, they are ${(t.bytes / 1e6).toFixed(1)} MB before the database presses them together.`
  );
  if (write)
    console.log(
      `${t.written} are whole now.${t.moved ? ` ${t.moved} changed in the same moment: run this once more.` : ""}`
    );
  else console.log("Nothing was written.");
  if (t.gone) console.log(`${t.gone} were left: none of their questions is in the bank any more.`);
  if (t.unread.length)
    console.log(
      `${t.unread.length} were left: their cards could not be read. ${t.unread.join(" ")}`
    );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
