// A page inside the app (the student, tutor, school and admin areas) that calls notFound(), for example a
// lesson link with an id that no longer exists: the same screen as the site's 404 page
// ((site)/not-found.tsx), with the way back to where they were. Next.js loads this file's imports on every
// route, so it must never import a stylesheet or the site's words, and leaves the drawing to LateAdrift.
import type { Metadata } from "next";
import LateAdrift, { BackLink } from "@/components/lost/LateAdrift";

export const metadata: Metadata = {
  title: { absolute: "Page not found | Karman Prep" },
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <LateAdrift
      // the site's own words (site-copy.ts, "not found ..."; not-found.test.ts keeps the two the same)
      title="Umm... where are we?"
      text="This page does not exist."
      home="Go to the home page"
    >
      <BackLink>Take me back</BackLink>
    </LateAdrift>
  );
}
