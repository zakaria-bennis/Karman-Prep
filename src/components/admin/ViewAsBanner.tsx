// The admin's "view as" notice, drawn on the server by each portal's layout (lib/admin/view-as-areas.ts),
// so its Exit posts even before the page's scripts start. Nothing for anyone else.
import { readViewAs } from "@/lib/admin/view-as";
import ImpersonationBanner from "./ImpersonationBanner";

export default async function ViewAsBanner() {
  const viewAs = await readViewAs();
  return viewAs ? <ImpersonationBanner role={viewAs.role} userName={viewAs.userName} /> : null;
}
