import "server-only";
/*
 * The emails that answer a Cohort or Private guarantee claim, sent once the decision is saved: the student's, and
 * one to each connected parent. Never throws: an email that cannot be sent never undoes a decision, and the admin
 * is told to write by hand.
 */
import { sendOnce } from "@/lib/mail/again";
import { claimAnswered } from "@/lib/mail/family-news";
import { links, nameOf, parentsOf, people } from "@/lib/mail/runs/kit";
import { claimApproved, claimRefused } from "@/lib/mail/student";
import { settingsHref } from "@/lib/portal/settings-rules";
import { appUrl } from "@/lib/reserve/notify";
import { untypedAdmin } from "@/lib/school/db";

export async function tellGuaranteeAnswer(
  claimId: string,
  clerkId: string,
  answer: { gives: string } | { reason: string }
): Promise<boolean> {
  try {
    const db = untypedAdmin();
    const student = (await people(db, [clerkId], "clerk_id")).get(clerkId);
    if (!student) return false;
    const key = `guarantee-claim:${claimId}`;
    const mine = { first: student.first_name, url: `${appUrl()}${settingsHref("guarantee")}` };
    let told = false;
    if (student.email) {
      told = await sendOnce({
        id: "claim-answered",
        key,
        userId: student.id,
        to: student.email,
        mail:
          "gives" in answer
            ? claimApproved({ ...mine, ...answer })
            : claimRefused({ ...mine, ...answer }),
      })
        .then(() => true)
        .catch((e: unknown) => {
          console.error("[guarantee] answer not emailed:", e instanceof Error ? e.message : e);
          return false;
        });
    }
    for (const parent of (await parentsOf(db, [student.id])).get(student.id) ?? []) {
      if (!parent.email) continue;
      await sendOnce({
        id: "claim-answered",
        key: `${key}:${parent.id}`,
        userId: parent.id,
        to: parent.email,
        mail: claimAnswered({
          student: nameOf(student),
          answer,
          url: links.parent(student.id, "guarantee"),
          open: "Open the guarantee",
        }),
      }).catch((e: unknown) => console.error("[guarantee] a parent was not told", e));
    }
    return told;
  } catch (e) {
    console.error("[guarantee] answer not emailed:", e instanceof Error ? e.message : e);
    return false;
  }
}
