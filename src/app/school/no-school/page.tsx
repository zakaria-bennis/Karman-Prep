/*
 * Someone the school portal does not open for: a teacher taken off a school, one signed in with another email
 * than the one invited, or a school that was closed. It says which, and what to do.
 */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ViewAsBanner from "@/components/admin/ViewAsBanner";
import { portalFor } from "@/lib/auth/portal-home";
import { loadNoSchool, loadSchoolContext } from "@/lib/school/access";
import BoardFrame from "../_portal/BoardFrame";
import { NoSchool } from "../_portal/NoSchool";

export const metadata: Metadata = { title: "School" };
export const dynamic = "force-dynamic";

export default async function NoSchoolPage() {
  if (await loadSchoolContext()) redirect("/school");
  const me = await loadNoSchool();
  if (!me) redirect("/auth/sign-in?redirect_url=/school");
  return (
    <>
      <ViewAsBanner />
      <BoardFrame>
        <NoSchool
          email={me.email}
          closed={me.closed}
          viewing={me.viewing}
          // the portal of their role itself: /portal would send a closed school's teacher back here
          home={portalFor({ role: me.role, schoolMember: false })}
        />
      </BoardFrame>
    </>
  );
}
