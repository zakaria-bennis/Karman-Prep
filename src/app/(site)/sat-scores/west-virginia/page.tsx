import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import WestVirginia from "@/components/site/states/WestVirginia";
import StateWorld from "@/components/site/states/StateWorld";
import { sharePicture } from "@/lib/marketing/search/share";
import { WEST_VIRGINIA_PAGE as W } from "@/lib/marketing/search/states/west-virginia";

export const metadata = pageMeta(
  "/sat-scores/west-virginia",
  W.title,
  W.description,
  sharePicture("state", "west-virginia", "en")
);

export default function WestVirginiaPage() {
  return (
    <SitePage
      kind="lit"
      next="state"
      className={litFonts}
      world={<StateWorld state="west-virginia" />}
    >
      <WestVirginia />
    </SitePage>
  );
}
