import { countryMeta, CountryRoute } from "@/components/site/search/country-route";

type Props = { params: Promise<{ country: string }> };

/* The French version, for the countries that have one. Drawn on every visit, as the English one is. */
export const dynamic = "force-dynamic";
export const generateMetadata = (props: Props) => countryMeta(props, "fr");

export default function CountryPageInFrench({ params }: Props) {
  return <CountryRoute params={params} lang="fr" />;
}
