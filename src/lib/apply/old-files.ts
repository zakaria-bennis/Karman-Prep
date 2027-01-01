import "server-only";
// The files of somebody who applied before January 2027, with the page's first form: a resume and one video, in the
// bucket that form used. Nothing new goes there. Once the last of those applications is deleted, this file goes too.
import { untypedAdmin } from "@/lib/school/db";

const files = () => untypedAdmin().storage.from("tutor-applications");

/** Links good for half an hour. */
export async function oldFiles(id: string): Promise<{ name: string; url: string }[]> {
  const { data, error } = await files().list(id);
  if (error) throw new Error(`old files: ${error.message}`);
  const found = await Promise.all(
    (data ?? []).map(async (f) => ({
      name: f.name,
      url: (await files().createSignedUrl(`${id}/${f.name}`, 1800)).data?.signedUrl ?? "",
    }))
  );
  return found.filter((f) => f.url);
}

/** Throws unless they are gone. */
export async function removeOldFiles(id: string): Promise<void> {
  const list = async () => {
    const { data, error } = await files().list(id);
    if (error) throw new Error(`old files: ${error.message}`);
    return (data ?? []).map((f) => `${id}/${f.name}`);
  };
  const there = await list();
  if (!there.length) return;
  const { error } = await files().remove(there);
  if (error) throw new Error(`old files: ${error.message}`);
  if ((await list()).length) throw new Error("old files: one is still there");
}
