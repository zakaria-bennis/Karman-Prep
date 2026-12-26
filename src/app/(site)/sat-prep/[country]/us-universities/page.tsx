import { guideMeta, GuideRoute } from "@/components/site/search/guide-route";

type Props = { params: Promise<{ country: string }> };

/* Drawn on every visit: a deadline that has passed leaves the guide the next day. */
export const dynamic = "force-dynamic";
export const generateMetadata = (props: Props) => guideMeta(props, "en");

export default function GuidePage({ params }: Props) {
  return <GuideRoute params={params} lang="en" />;
}
