import { guideMeta, GuideRoute } from "@/components/site/search/guide-route";

type Props = { params: Promise<{ country: string; lang: string }> };

/* The country's guide in the language students there study in, at its own address: /sat-prep/morocco/fr/us-universities.
   Drawn on every visit, as the English one is. */
export const dynamic = "force-dynamic";
export const generateMetadata = async ({ params }: Props) =>
  guideMeta({ params }, (await params).lang);

export default async function GuideInItsLanguage({ params }: Props) {
  return <GuideRoute params={params} lang={(await params).lang} />;
}
