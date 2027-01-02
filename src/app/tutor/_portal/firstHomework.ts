// Every student's homework, read with the page when it is opened on Homework, so the list is there at first sight
// (useHomework.ts keeps it up after). On any other page, or when it cannot be read, null: then the page reads it.
import "server-only";
import { LIST_MAX } from "@/app/api/tutor/homework/most";
import { teachable, type TutorCaller } from "@/lib/tutor-portal/access";
import type { StudentHomework } from "@/lib/tutor-portal/homework-list";
import { loadHomeworkList } from "@/lib/tutor-portal/homework-list-server";
import { chunks } from "@/lib/tutor-portal/paged";

export async function firstHomework(
  caller: TutorCaller,
  page: string | string[] | undefined,
  clerkIds: readonly string[]
): Promise<StudentHomework[] | null> {
  if (page !== "homework" || !clerkIds.length) return null;
  try {
    const mine = await teachable(caller, clerkIds);
    return (
      await Promise.all(chunks(mine, LIST_MAX).map((some) => loadHomeworkList(caller, some)))
    ).flat();
  } catch (e) {
    console.error("[tutor homework] not read with the page:", (e as Error)?.message ?? e);
    return null;
  }
}
