import SitePage from "@/components/site/SitePage";
import CountryHub from "@/components/site/search/CountryHub";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { HUB } from "@/lib/marketing/search/countries/words";

export const metadata = pageMeta(ROUTES.satPrep, HUB.title, HUB.description);

export default function SatPrepAbroadPage() {
  return (
    <SitePage kind="lit" next="satPrep" className={litFonts}>
      <CountryHub />
    </SitePage>
  );
}
