import { guideMeta, GuideRoute } from "@/components/site/search/guide-route";

type Props = { params: Promise<{ country: string }> };

/* The French guide, for the countries that have one. Drawn on every visit, as the English one is. */
export const dynamic = "force-dynamic";
export const generateMetadata = (props: Props) => guideMeta(props, "fr");

export default function GuidePageInFrench({ params }: Props) {
  return <GuideRoute params={params} lang="fr" />;
}
