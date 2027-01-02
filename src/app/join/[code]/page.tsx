// /join/[code]: a tutor's shared link. A signed-in student reads whose group it is and what that tutor
// will see, and presses Join (./actions.ts); opening the link changes nothing. Already in the group, they
// land on the portal's home. If the code can't be used as it is (wrong code, a full group, already in
// another tutor's group), they land in Settings (Parent, tutor and class) with the code filled in, where
// the reason is shown. A parent or a tutor is told the link is for the student. Signed out, they sign up first and come back to the same link.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeAuth } from "@/lib/auth/dev-auth";
import { askFirst } from "@/lib/onboarding/link-back";
import { toSettings } from "@/lib/portal/settings-redirects";
import { tryCode } from "@/lib/security/code-tries";
import { redeemCodeSchema } from "@/lib/tutor-affiliate/schemas";
import { affiliateDeps } from "@/lib/tutor-affiliate/server";
import { isOwnAffiliateCode, viewAffiliateCode } from "@/lib/tutor-affiliate/service";
import { ForStudent, notStudent, unasked } from "../ForStudent";
import { JoinTutor } from "./JoinTutor";

export const metadata: Metadata = {
  title: "Join your tutor",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/** Whose group the code opens for this account. Looking makes a brand-new account no record: an adult who leaves the
 *  page was a student from then on. Join makes it (actions.ts). */
async function look(clerkId: string, rawCode: string) {
  const parsed = redeemCodeSchema.safeParse({ code: rawCode });
  if (!parsed.success) return null;
  try {
    // too many codes: Settings opens with this one filled in, and says so when it is sent
    const read = await tryCode(clerkId, async () => {
      const found = await viewAffiliateCode(affiliateDeps, {
        studentClerkId: clerkId,
        rawCode: parsed.data.code,
      });
      return { ok: !!found, found };
    });
    return "found" in read ? read.found : null;
  } catch (error) {
    console.error("[join] reading a tutor's link failed:", error);
    return null;
  }
}

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const clean = decodeURIComponent(code).slice(0, 20);
  const { userId } = await safeAuth();
  const other = userId && (await notStudent(userId));
  if (other) {
    const own =
      other.who === "tutor" &&
      (await isOwnAffiliateCode(affiliateDeps, { clerkId: other.clerkId, rawCode: clean }));
    return (
      <ForStudent
        who={other.who}
        own={own}
        what="It puts them in their tutor's group."
        backTo={"/join/" + encodeURIComponent(clean)}
      />
    );
  }
  const found = userId ? await look(userId, clean) : null;
  if (found?.state === "already") redirect("/dashboard/student");
  if (found) return <JoinTutor tutorName={found.tutorName} code={clean} />;
  // a code to put right is put right in a student's Settings: a new account says who it is for first
  const back = "/join/" + encodeURIComponent(clean);
  if (userId && (await unasked(userId))) redirect(askFirst(back));
  return toSettings("people", { code: clean }, back);
}
