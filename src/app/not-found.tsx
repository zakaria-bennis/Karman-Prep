// A page inside the app (the student, tutor, school and admin areas) that calls notFound(), for example a
// lesson link with an id that no longer exists: words on the sky (components/lost/SkyNote.tsx) and the way back.
// Next.js loads this file's imports on every route, so it must never import a stylesheet. The marketing site's
// 404 page is (site)/not-found.tsx.
import type { Metadata } from "next";
import BackLink from "@/components/lost/BackLink";
import LostKarman from "@/components/lost/LostKarman";
import { SkyNote } from "@/components/lost/SkyNote";
import { SITE } from "@/lib/marketing/site-copy";

export const metadata: Metadata = {
  title: { absolute: "Page not found | Karman Prep" },
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <SkyNote
      tone="app"
      title={SITE["not found title"]}
      text={SITE["not found text"]}
      karman={<LostKarman />}
    >
      <BackLink>Go back</BackLink>
    </SkyNote>
  );
}
