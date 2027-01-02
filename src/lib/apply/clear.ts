import "server-only";
// What is not kept: an application that was never sent, and the files of one that was decided. Once a day, after the SAT
// dates (api/cron/sync-sat-dates). The times are in rules.ts, and the Privacy page says them.
import { untypedAdmin } from "@/lib/school/db";
import { FILES_DAYS, UNSENT_DAYS } from "./rules";
import { remove, removeFiles, table } from "./store";

const before = (days: number, now: number) => new Date(now - days * 86_400_000).toISOString();

/** One that fails does not hold up the others, and is tried again tomorrow. Throws at the end, so it is heard. */
export async function dropOldApplications(now = Date.now()): Promise<void> {
  const [unsent, decided] = await Promise.all([
    table()
      .select("id")
      .eq("status", "started")
      .lt("updated_at", before(UNSENT_DAYS, now))
      .limit(200),
    table()
      .select("id")
      .in("status", ["accepted", "declined"])
      .is("files_gone_at", null)
      .lt("decided_at", before(FILES_DAYS, now))
      .limit(200),
  ]);
  const error = unsent.error ?? decided.error;
  if (error) throw new Error(`old applications: ${error.message}`);
  let failed = 0;
  const each = async (rows: unknown, work: (id: string) => Promise<void>) => {
    for (const { id } of (rows ?? []) as { id: string }[])
      await work(id).catch((e: Error) => {
        failed += 1;
        console.error("[apply] not deleted yet:", e.message);
      });
  };
  await each(unsent.data, remove);
  await each(decided.data, async (id) => {
    await removeFiles(id);
    const rows = await untypedAdmin()
      .from("tutor_application_files")
      .delete()
      .eq("application_id", id);
    const gone = await table()
      .update({ files_gone_at: new Date(now).toISOString() })
      .eq("id", id);
    const wrong = rows.error ?? gone.error;
    if (wrong) throw new Error(wrong.message);
  });
  if (failed) throw new Error(`old applications: ${failed} could not be deleted`);
}
