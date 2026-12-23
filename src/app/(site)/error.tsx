"use client";

// A marketing page that failed to draw: the site's frame stays, with one sentence, a way to try again and
// the way home. Nothing about the failure itself is shown to the visitor.
import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { TextLink } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import { SITE } from "@/lib/marketing/site-copy";

export default function SiteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  useEffect(() => {
    console.error("[site] page failed:", error.digest ?? error.message);
  }, [error]);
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
