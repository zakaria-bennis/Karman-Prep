// /dashboard/student/scholarship: The Summit Scholarship lives in Settings (Scholarship), where a
// student it is for uploads their score report and sees where their claim stands.
import { toSettings } from "@/lib/portal/settings-redirects";

export const dynamic = "force-dynamic";

export default async function Page() {
  return toSettings("scholarship", {}, "/dashboard/student/scholarship", true);
}
