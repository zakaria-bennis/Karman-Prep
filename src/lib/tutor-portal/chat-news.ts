import "server-only";
// What is new in a tutor's chats, by itself: the number on Chat and the parents in its list, looked at about once a
// minute (src/app/tutor/_portal/useChatNews.ts), without the sessions, the homework and the pay of the whole portal.
import { fetchTutorScope } from "@/lib/supabase/queries/tutor";
import type { TutorCaller } from "./access";
import { people } from "./load";
import { firstNameOr, fullNameOr } from "./person-name";
import type { TutorData } from "./types";
import { closedClassStudents, listedFamilies, unreadChats, unreadClasses } from "./unread-chats";

export type ChatNews = Pick<TutorData, "unread" | "unreadClasses" | "families">;

/** Throws when a part of it cannot be read. */
export async function chatNews(caller: TutorCaller): Promise<ChatNews> {
  const scope = await fetchTutorScope(caller.clerkId);
  const [found, closed] = await Promise.all([
    people(scope.studentClerkIds, "clerk_id"),
    closedClassStudents(caller.userId, scope.studentClerkIds),
  ]);
  const students = found.map((p) => ({
    id: p.id,
    first: firstNameOr(p, "Student"),
    name: fullNameOr(p, "Student"),
  }));
  const [unread, inClasses, families] = await Promise.all([
    unreadChats(caller.userId, [...students, ...closed]),
    unreadClasses(
      caller.userId,
      scope.cohorts.map((c) => c.id)
    ),
    listedFamilies(caller.userId, students, closed),
  ]);
  return { unread, unreadClasses: inClasses, families };
}
