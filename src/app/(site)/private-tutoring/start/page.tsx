import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import PackageChoice, {
  type PackageOption,
  type PackageWords,
} from "@/components/site/private/PackageChoice";
import { privatePack } from "@/components/site/deal/pricing-data";
import { PRIVATE_FACTS as F } from "@/components/site/private/facts";
import { ROUTES } from "@/components/site/routes";
import { PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { section } from "@/lib/marketing/site-copy";

export const metadata = pageMeta(
  ROUTES.privateStart,
  "Choose a private SAT tutoring package | Karman Prep",
  `${PRIVATE_PACKAGES.map((p) => `${p.name}, ${p.hours} one-hour sessions for ${F[p.id === "private-10" ? "small" : "large"].price}`).join(", or ")}. Buy a package now, or book a free call first.`
);

/** Choosing a private package (founder, 2026-11-28): both packages, one picked, then buying it now
 *  (the main way) or an optional free call first. ?plan=private-10 or private-20 opens with that one picked;
 *  Private 20 otherwise, the package the Private page leads with. */
export default async function PrivateStartPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const { plan } = await searchParams;
  const first = plan === "private-10" ? "private-10" : "private-20";
  const words = section(34);
  const packs = section(33);
  /** Its first line and its guarantee, in the words of the package's own card. */
  const said = (id: PackageOption["id"]) => {
    const { bullets, guarantee } = privatePack(id);
    return { sessions: bullets[0], promise: guarantee };
  };
  const options: PackageOption[] = [
    {
      id: "private-10",
      name: F.small.name,
      price: F.small.price,
      each: F.small.each,
      ...said("private-10"),
    },
    {
      id: "private-20",
      name: F.large.name,
      price: F.large.price,
      each: F.large.each,
      ...said("private-20"),
      badge: `${packs.save} ${F.saved}`,
    },
  ];
  const w: PackageWords = {
    headline: words.headline,
    back: RESERVE.back,
    pick: words.pick,
    per: words.per,
    call: words.call,
    callNote: words["call note"],
    buy: words.buy,
    buyNote: words["buy note"],
  };
  return (
    <SitePage kind="lit" noTheme className={litFonts}>
      <section className="pg-hero gq rs-page" id="top" aria-labelledby="pk-h">
        <div className="mist" aria-hidden="true" />
        <PackageChoice
          options={options}
          first={first}
          w={w}
          backHref={`${ROUTES.private}#packages`}
          callHref="/call?plan={id}"
          buyHref={`${ROUTES.checkout}?plan={id}`}
        />
      </section>
    </SitePage>
  );
}
