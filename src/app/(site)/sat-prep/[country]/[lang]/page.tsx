import { countryMeta, CountryRoute } from "@/components/site/search/country-route";

type Props = { params: Promise<{ country: string; lang: string }> };

/* The country's page in the language students there study in, at its own address: /sat-prep/morocco/fr.
   Drawn on every visit, as the English one is. */
export const dynamic = "force-dynamic";
export const generateMetadata = async ({ params }: Props) =>
  countryMeta({ params }, (await params).lang);

export default async function CountryPageInItsLanguage({ params }: Props) {
  return <CountryRoute params={params} lang={(await params).lang} />;
}
