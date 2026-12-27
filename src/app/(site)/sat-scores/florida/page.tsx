import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import Florida from "@/components/site/states/Florida";
import StateWorld from "@/components/site/states/StateWorld";
import { sharePicture } from "@/lib/marketing/search/share";
import { FLORIDA_PAGE as W } from "@/lib/marketing/search/states/florida";

export const metadata = pageMeta(
  "/sat-scores/florida",
  W.title,
  W.description,
  sharePicture("state", "florida", "en")
);

export default function FloridaPage() {
  return (
    <SitePage kind="lit" next="state" className={litFonts} world={<StateWorld state="florida" />}>
      <Florida />
    </SitePage>
  );
}
