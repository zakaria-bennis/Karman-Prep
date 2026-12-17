// Every school page sits in the frame: the live landscape, the menu and the account. Only members of
// a school (its admins and teachers) get in; anyone else goes to their own portal.
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requireSchoolContext } from "@/lib/school/access";
import Frame from "../_portal/Frame";
import ViewAsBanner from "@/components/admin/ViewAsBanner";

export const metadata: Metadata = { title: { default: "School", template: "%s | Karman" } };
export const dynamic = "force-dynamic";

export default async function SchoolLayout({ children }: { children: ReactNode }) {
  const ctx = await requireSchoolContext();
  // the "view as" notice outside the frame, so it is fixed to the screen, not to the frame
  return (
    <>
      <ViewAsBanner />
      <Frame
        admin={ctx.role === "admin"}
        name={ctx.viewer.firstName ?? ctx.viewer.email ?? "You"}
        school={ctx.school.name}
      >
        {children}
      </Frame>
    </>
  );
}
