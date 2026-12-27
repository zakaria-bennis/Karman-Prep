import { countryMeta, CountryRoute } from "@/components/site/search/country-route";

type Props = { params: Promise<{ country: string }> };

/* Drawn on every visit: a test that has been given leaves the page the next day. */
export const dynamic = "force-dynamic";
export const generateMetadata = (props: Props) => countryMeta(props, "en");

export default function CountryPage({ params }: Props) {
  return <CountryRoute params={params} lang="en" />;
}
