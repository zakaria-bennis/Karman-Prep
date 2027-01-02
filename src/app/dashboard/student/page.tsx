// The student portal (founder, 2026-11-21: the rebuilt portal is the only one). Everything the
// student sees is read here on the server (src/lib/portal/load.ts) and drawn by the portal in
// ./_portal, which the design page /dev/shell also shows with made-up students.
//   ?page=library|progress|mistakes|rewards|homework|schedule|chat|settings opens that tab, so the
//   quiz screens can send a student back to where they came from.
import type { Metadata } from "next";
import { headers } from "next/headers";
import { after } from "next/server";
import { FirstDraw } from "@/components/portal/FirstDraw";
import { endKeptPlans } from "@/lib/checkout/package-rules";
import { syncProWithCohort } from "@/lib/checkout/pro-until-cohort";
import { claimsToAnswer } from "@/lib/parent/invites";
import { keepMet } from "@/lib/portal/characters-kept";
import { loadPortalData, startPortalReads, within, type PortalReads } from "@/lib/portal/load";
import { firstLayoutOf } from "@/lib/quiz/first-layout";
import { accountRow } from "@/lib/student/account";
import { loadStudentContext } from "@/lib/student/context";
import { nextSatDateOnLoad } from "@/lib/student/sat-dates";
import Portal from "./_portal/Shell";

export const metadata: Metadata = { title: "Your portal" };
export const dynamic = "force-dynamic";

/** How long the page waits for the next SAT date once the saved one is behind the student. */
const SAT_DATE_WAIT_MS = 2000;

export default async function StudentPortalPage() {
  // the portal's own reads start as soon as the student is known, beside the account and plan reads;
  // those that need the account and plan, the moment both are in
  let early: PortalReads | undefined;
  let movedDate: Promise<string | null> | undefined;
  const ctx = await loadStudentContext(
    // the student's own load banks their unpaid run coins; an admin viewing as them writes nothing
    (clerkId, isImpersonating) => {
      early = startPortalReads(clerkId, Date.now(), !isImpersonating);
      // a Pro plan a late Private package kept, and that a later SAT date should have
      // ended but Stripe refused then, is tried again on each of the student's own loads, after the
      // page is sent (package-rules.ts; one read when there is nothing to do). Then a Pro plan kept
      // until a Cohort seat opens is set to end that day (pro-until-cohort.ts, never throws)
      if (!isImpersonating)
        after(() =>
          endKeptPlans(clerkId)
            .then(
              () => undefined,
              (e: unknown) => console.error("[portal] ending a kept plan failed:", e)
            )
            .then(() => syncProWithCohort(clerkId))
        );
      // once their next SAT is behind them, the following date they chose becomes next, on this very
      // page (the nightly job does the same for everyone; sat-dates.ts). The account is read already
      if (!isImpersonating)
        movedDate = within(
          accountRow(clerkId).then((row) => nextSatDateOnLoad(clerkId, row)),
          SAT_DATE_WAIT_MS,
          null
        );
    },
    (account) => early?.onAccount(account)
  );
  ctx.testDate = (await movedDate) ?? ctx.testDate;
  // the past sittings (the Mistake Log's questions, the largest part by far) follow the first screen
  // instead of holding it back (speed pass, 2026-12-27; portalData.tsx reads them)
  const [data, claims] = await Promise.all([
    loadPortalData(ctx, early, { sittings: "later" }),
    // a parent waiting for this student's yes; only the student answers, so an admin viewing is not asked.
    // Unread, it is still in Settings, which says when it cannot be read
    ctx.isImpersonating
      ? []
      : claimsToAnswer(ctx.userId).catch((e: unknown) => {
          console.error("[portal] a parent's request could not be read:", e);
          return [];
        }),
  ]);
  // a character whose challenge is met is theirs for good from this moment on
  if (!ctx.isImpersonating) after(() => keepMet(ctx.clerkId, data));
  // a class is said at the student's own hour, which the server knows once their time zone is kept (useKeepZone.ts)
  const zone = data.timeZone ?? (data.homework?.classes.length ? null : data.today.own?.zone);
  const phone = firstLayoutOf(await headers()) === "compact";
  return (
    <FirstDraw phone={phone} zone={zone}>
      <Portal data={data} viewingAs={ctx.isImpersonating} claims={claims} />
    </FirstDraw>
  );
}
