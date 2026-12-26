import { notFound } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { HELD_PAGES } from "@/components/site/routes";
import Georgia from "@/components/site/states/Georgia";
import StateWorld from "@/components/site/states/StateWorld";
import { sharePicture } from "@/lib/marketing/search/share";
import { GEORGIA_PAGE as W } from "@/lib/marketing/search/states/georgia";

const AT = "/sat-scores/georgia";
export const metadata = pageMeta(
  AT,
  W.title,
  W.description,
  sharePicture("state", "georgia", "en")
);

export default function GeorgiaPage() {
  if (HELD_PAGES.includes(AT)) notFound();
  return (
    <SitePage kind="lit" next="state" className={litFonts} world={<StateWorld state="georgia" />}>
      <Georgia />
    </SitePage>
  );
}
