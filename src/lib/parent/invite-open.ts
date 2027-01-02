import "server-only";
import { rememberedInvitePath } from "./invite-resume";
import { viewStudentInvite } from "./student-invites";

/** Where the invite this browser remembers leads, while it is open. Null for one that is over: its page was seen, and
 *  every way on from it came back to it. Not read: the invite's own page tries again. Get started and /portal both go by
 *  this: when only one of them did, they sent each other the page until it was empty. */
export async function openInvitePath(remembered: string | undefined): Promise<string | null> {
  const path = rememberedInvitePath(remembered);
  if (!path || !remembered) return null;
  const open = await viewStudentInvite(remembered).then(
    ({ state }) => state === "open",
    () => true
  );
  return open ? path : null;
}
