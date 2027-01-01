// The name of a class this member may see, one that is closed too, for the title of its pages.
import { closedClasses, requireSchoolContext, visibleClasses } from "@/lib/school/access";

export async function classTitle(params: Promise<{ classId: string }>): Promise<string | null> {
  const ctx = await requireSchoolContext();
  const { classId } = await params;
  const named = (list: readonly { id: string; name: string }[]) =>
    list.find((c) => c.id === classId)?.name;
  return named(await visibleClasses(ctx)) ?? named(await closedClasses(ctx)) ?? null;
}
