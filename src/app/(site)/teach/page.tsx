// Teach at Karman: the whole application, from the first word to the last. A browser that began one gets it back with the
// page, so nothing jumps.
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import Application from "@/components/site/teach/Application";
import { keptOf, type Kept } from "@/lib/apply/kept";
import { heldBy } from "@/lib/apply/store";
import { heldHash } from "@/lib/apply/token";
import Frame from "./Frame";

export const metadata = pageMeta(
  ROUTES.teach,
  "SAT tutor jobs, online | Karman Prep",
  "Apply to teach the SAT at Karman, live and online, one-on-one and in small classes. Apply on your phone or your laptop."
);

async function kept(): Promise<Kept | null> {
  const held = await heldHash();
  if (!held) return null;
  try {
    const app = await heldBy(held);
    return app && (await keptOf(app, app.guest));
  } catch (e) {
    console.error("[teach] page:", e instanceof Error ? e.message : e);
    return null;
  }
}

export default async function TeachPage() {
  return (
    <Frame>
      <Application kept={await kept()} />
    </Frame>
  );
}
