import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import SouthCarolina from "@/components/site/states/SouthCarolina";
import StateWorld from "@/components/site/states/StateWorld";
import { sharePicture } from "@/lib/marketing/search/share";
import { CAROLINA_PAGE as W } from "@/lib/marketing/search/states/south-carolina";

export const metadata = pageMeta(
  "/sat-scores/south-carolina",
  W.title,
  W.description,
  sharePicture("state", "south-carolina", "en")
);

export default function SouthCarolinaPage() {
  return (
    <SitePage
      kind="lit"
      next="state"
      className={litFonts}
      world={<StateWorld state="south-carolina" />}
    >
      <SouthCarolina />
    </SitePage>
  );
}
