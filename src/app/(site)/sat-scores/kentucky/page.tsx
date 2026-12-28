import { notFound } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { heldFromVisitors } from "@/components/site/routes";
import StateWorld from "@/components/site/states/StateWorld";
import Kentucky from "@/components/site/states/Kentucky";
import { sharePicture } from "@/lib/marketing/search/share";
import { KENTUCKY_PAGE as W } from "@/lib/marketing/search/states/kentucky";

const PAGE = "/sat-scores/kentucky";

export const metadata = pageMeta(
  PAGE,
  W.title,
  W.description,
  sharePicture("state", "kentucky", "en")
);

export default function KentuckyPage() {
  // waits for the founder's yes (HELD_PAGES): until then it opens only under `npm run dev:next`
  if (heldFromVisitors(PAGE)) notFound();
  return (
    <SitePage kind="lit" next="state" className={litFonts} world={<StateWorld state="kentucky" />}>
      <Kentucky />
    </SitePage>
  );
}
