import { notFound } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { HELD_PAGES } from "@/components/site/routes";
import Louisiana from "@/components/site/states/Louisiana";
import StateWorld from "@/components/site/states/StateWorld";
import { sharePicture } from "@/lib/marketing/search/share";
import { LOUISIANA_PAGE as W } from "@/lib/marketing/search/states/louisiana";

const AT = "/sat-scores/louisiana";
export const metadata = pageMeta(
  AT,
  W.title,
  W.description,
  sharePicture("state", "louisiana", "en")
);

export default function LouisianaPage() {
  if (HELD_PAGES.includes(AT)) notFound();
  return (
    <SitePage kind="lit" next="state" className={litFonts} world={<StateWorld state="louisiana" />}>
      <Louisiana />
    </SitePage>
  );
}
