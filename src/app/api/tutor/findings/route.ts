// What to teach, read after a page of the tutor portal is already on the screen: each student's
// findings, and a class's (src/lib/tutor-portal/findings.ts). A GET of its own, not a server action,
// because actions run one at a time and this must never hold up a press.
//   ?students=<clerk id>,<clerk id>   up to 12
//   ?classes=<cohort id>              up to 6
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { leadsClass, teachable, tutorCaller } from "@/lib/tutor-portal/access";
import { loadClassFindings, loadFindings } from "@/lib/tutor-portal/findings-server";
import type { ClassFinding, Findings } from "@/lib/tutor-portal/findings";
import { people } from "@/lib/tutor-portal/load";

export interface FindingsReply {
  /** By Clerk id; null when that student's answers could not be read. */
  students: Record<string, Findings | null>;
  classes: Record<string, ClassFinding[] | null>;
}

const split = (max: number, id: z.ZodType<string, string>) =>
  z
    .string()
    .optional()
    .transform((s) => (s ? s.split(",") : []))
    .pipe(z.array(id).max(max));
const query = z.object({
  students: split(12, z.string().min(1).max(64)),
  classes: split(6, z.string().uuid()),
});

export async function GET(req: NextRequest) {
  const caller = await tutorCaller();
  if (!caller) return NextResponse.json({ error: "Sign in as a tutor." }, { status: 401 });
  const parsed = query.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Not found." }, { status: 400 });
  const [mine, led] = await Promise.all([
    teachable(caller, parsed.data.students),
    Promise.all(
      parsed.data.classes.map((id) => leadsClass(caller, id).then((ok) => (ok ? [id] : [])))
    ).then((x) => x.flat()),
  ]);
  const who = await people(mine, "clerk_id");
  const [students, classes] = await Promise.all([
    Promise.all(
      who.map(
        async (p) =>
          [
            p.clerk_id,
            await loadFindings({
              clerkId: p.clerk_id,
              first: p.first_name?.trim() || "This student",
            }),
          ] as const
      )
    ),
    Promise.all(led.map(async (id) => [id, await loadClassFindings(id)] as const)),
  ]);
  const reply: FindingsReply = {
    students: Object.fromEntries(students),
    classes: Object.fromEntries(classes),
  };
  return NextResponse.json(reply, { headers: { "cache-control": "private, no-store" } });
}
