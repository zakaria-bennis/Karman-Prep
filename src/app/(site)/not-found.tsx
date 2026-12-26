// An address that doesn't exist: the founder's words on the sky (components/lost/SkyNote.tsx) and the way home.
// Shown for a marketing page that calls notFound() and, through [...missing]/page.tsx, for any address that
// matches no page. The student app's missing pages use src/app/not-found.tsx.
import LostKarman from "@/components/lost/LostKarman";
import { SkyNote } from "@/components/lost/SkyNote";
import { ROUTES } from "@/components/site/routes";
import { SITE } from "@/lib/marketing/site-copy";

export default function NotFound() {
  return (
    <SkyNote
      tone="site"
      title={SITE["not found title"]}
      text={SITE["not found text"]}
      karman={<LostKarman />}
    >
      <a href={ROUTES.home}>{SITE["not found home"]}</a>
    </SkyNote>
  );
}
