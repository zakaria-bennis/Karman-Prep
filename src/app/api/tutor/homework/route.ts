// The tutor's Homework page, read after it is on the screen (src/lib/tutor-portal/homework-list.ts): each student's
// homework, and what is chosen for the ones with none. A GET of its own, not a server action, because actions run
// one at a time and this must never hold up a press.
//   ?list=<clerk id>,<clerk id>     up to LIST_MAX
//   ?offers=<clerk id>,<clerk id>   up to OFFERS_MAX, each read from many tables
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { teachable, tutorCaller } from "@/lib/tutor-portal/access";
import type { OfferSkill, StudentHomework } from "@/lib/tutor-portal/homework-list";
import { loadHomeworkList } from "@/lib/tutor-portal/homework-list-server";
import { loadOffers } from "@/lib/tutor-portal/homework-offers";
import { LIST_MAX, OFFERS_MAX } from "./most";

export interface HomeworkReply {
  list: StudentHomework[];
  /** By Clerk id: none with nothing to choose from, null when it could not be read. */
  offers: Record<string, OfferSkill[] | null>;
}

const ids = (max: number) =>
  z
    .string()
    .optional()
    .transform((s) => (s ? s.split(",") : []))
    .pipe(z.array(z.string().min(1).max(64)).max(max));
const query = z.object({ list: ids(LIST_MAX), offers: ids(OFFERS_MAX) });

export async function GET(req: NextRequest) {
  const caller = await tutorCaller();
  if (!caller) return NextResponse.json({ error: "Sign in as a tutor." }, { status: 401 });
  const parsed = query.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Not found." }, { status: 400 });
  try {
    const mine = new Set(
      await teachable(caller, [...new Set([...parsed.data.list, ...parsed.data.offers])])
    );
    const [list, offers] = await Promise.all([
      loadHomeworkList(
        caller,
        parsed.data.list.filter((id) => mine.has(id))
      ),
      loadOffers(
        caller,
        parsed.data.offers.filter((id) => mine.has(id))
      ),
    ]);
    const reply: HomeworkReply = { list, offers };
    return NextResponse.json(reply, { headers: { "cache-control": "private, no-store" } });
  } catch (e) {
    console.error("[tutor homework] could not be read:", (e as Error)?.message ?? e);
    return NextResponse.json({ error: "Not read." }, { status: 503 });
  }
}
