import { notFound } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { heldFromVisitors } from "@/components/site/routes";
import StateWorld from "@/components/site/states/StateWorld";
import Alabama from "@/components/site/states/Alabama";
import { sharePicture } from "@/lib/marketing/search/share";
import { ALABAMA_PAGE as W } from "@/lib/marketing/search/states/alabama";

const PAGE = "/sat-scores/alabama";

export const metadata = pageMeta(
  PAGE,
  W.title,
  W.description,
  sharePicture("state", "alabama", "en")
);

export default function AlabamaPage() {
  // waits for the founder's yes (HELD_PAGES): until then it opens only under `npm run dev:next`
  if (heldFromVisitors(PAGE)) notFound();
  return (
    <SitePage kind="lit" next="state" className={litFonts} world={<StateWorld state="alabama" />}>
      <Alabama />
    </SitePage>
  );
}
