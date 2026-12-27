import { notFound } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { heldFromVisitors } from "@/components/site/routes";
import StateWorld from "@/components/site/states/StateWorld";
import Louisiana from "@/components/site/states/Louisiana";
import { sharePicture } from "@/lib/marketing/search/share";
import { LOUISIANA_PAGE as W } from "@/lib/marketing/search/states/louisiana";

const PAGE = "/sat-scores/louisiana";

export const metadata = pageMeta(
  PAGE,
  W.title,
  W.description,
  sharePicture("state", "louisiana", "en")
);

export default function LouisianaPage() {
  // waits for the founder's yes (HELD_PAGES): until then it opens only under `npm run dev:next`
  if (heldFromVisitors(PAGE)) notFound();
  return (
    <SitePage kind="lit" next="state" className={litFonts} world={<StateWorld state="louisiana" />}>
      <Louisiana />
    </SitePage>
  );
}
