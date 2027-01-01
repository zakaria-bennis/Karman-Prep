"use client";

// What (site)/error.tsx shows: the site's frame stays, with one sentence, a way to try again and the way home.
// Nothing about the failure itself is shown to the visitor.
import { useRouter } from "next/navigation";
import { startTransition } from "react";
import SitePage from "./SitePage";
import { litFonts } from "./home/fonts";
import { TextLink } from "./parts";
import { ROUTES } from "./routes";
import { SITE } from "@/lib/marketing/site-copy";

export default function FailedPage({ reset }: { reset: () => void }) {
  const router = useRouter();
  return (
    <SitePage kind="lit" className={`${litFonts} relit rl-lost`}>
      <section className="lost">
        <div className="lost-in">
          <h1>{SITE["error title"]}</h1>
          <p className="lede">{SITE["error text"]}</p>
          <div className="lost-links">
            <button
              type="button"
              className="btn"
              onClick={() =>
                startTransition(() => {
                  router.refresh();
                  reset();
                })
              }
            >
              <span className="lb">{SITE["error retry"]}</span>
            </button>
            <TextLink label={SITE["not found home"]} href={ROUTES.home} />
          </div>
        </div>
      </section>
    </SitePage>
  );
}
