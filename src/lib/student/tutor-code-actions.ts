"use server";
// A tutor's code typed in Settings says whose group it opens before anyone is in it, like the tutor's link does
// (app/join/[code]). Joining shows that tutor the student's work, so it is asked first.
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { tryCode } from "@/lib/security/code-tries";
import { redeemCodeSchema } from "@/lib/tutor-affiliate/schemas";
import { affiliateDeps, requireClerkId } from "@/lib/tutor-affiliate/server";
import { viewAffiliateCode } from "@/lib/tutor-affiliate/service";

/** The tutor's name when the code opens a group for this student; null when joining has something else to say first
 *  (a wrong code, a full group, already in this one or in another tutor's). */
export async function actionWhoseCode(input: {
  code: string;
}): Promise<{ tutorName: string } | null> {
  const parsed = redeemCodeSchema.safeParse(input);
  if (!parsed.success) return null;
  const clerkId = await requireClerkId();
  await ensureUserRow(clerkId);
  // not counted as a wrong code here: joining follows at once and counts it
  const read = await tryCode(clerkId, async () => ({
    ok: true as const,
    found: await viewAffiliateCode(affiliateDeps, {
      studentClerkId: clerkId,
      rawCode: parsed.data.code,
    }),
  }));
  if (!("found" in read) || read.found?.state !== "open") return null;
  return { tutorName: read.found.tutorName };
}
