import { notFound } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import Georgia from "@/components/site/states/Georgia";
import StateWorld from "@/components/site/states/StateWorld";
import { HELD_PAGES } from "@/components/site/routes";
import { sharePicture } from "@/lib/marketing/search/share";
import { GEORGIA_PAGE as W } from "@/lib/marketing/search/states/georgia";

export const metadata = pageMeta(
  "/sat-scores/georgia",
  W.title,
  W.description,
  sharePicture("state", "georgia", "en")
);

export default function GeorgiaPage() {
  // held: its scene is being drawn again (founder, 2026-12-27)
  if (HELD_PAGES.includes("/sat-scores/georgia")) notFound();
  return (
    <SitePage kind="lit" next="state" className={litFonts} world={<StateWorld state="georgia" />}>
      <Georgia />
    </SitePage>
  );
}
