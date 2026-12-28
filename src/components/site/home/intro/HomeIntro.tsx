// The home page's intro (founder, 2026-12-23, on the calm draft: "I like the intro of the text coming down").
// The valley is there from the first moment. The letters of the logo fall over it one by one, the fox lands
// on the a, and the logo flies to its place in the menu while the headline rises (painted.css, claim-go). It
// is over in two and a half seconds, plays once per visit and is silent.
//
// This is a server component: the logo is in the page's own HTML and CSS, hidden unless the script in boot.ts
// (which also handles once per visit, reduced motion, Skip and the flight to the header) puts it up, so the
// page's words never wait for it and Skip works before the page's scripts arrive. The logo is the site's own
// (KarmanLogoLayers); each of its pieces is a layer the graphics card moves by CSS (HomeIntro.module.css,
// logoMotion.module.css), and the live valley starts only once it is over (after.ts), so nothing the page
// loads meanwhile can make the letters stutter (founder, 2026-12-28).
import { KarmanLogoLayers } from "@/components/shared/KarmanLogo";
import m from "@/components/shared/logoMotion.module.css";
import { SITE } from "@/lib/marketing/site-copy";
import { INTRO_BOOT, INTRO_PAGE_STYLE } from "./boot";
import s from "./HomeIntro.module.css";

export default function HomeIntro() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: INTRO_PAGE_STYLE }} />
      <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT }} />
      <div className={s.veil} data-intro="">
        <div className={`${s.fly} ${m.parts}`} id="ki-fly" aria-hidden="true">
          <KarmanLogoLayers tone="site" />
        </div>
        <button type="button" className={s.skip}>
          {SITE["intro skip"]}
        </button>
      </div>
    </>
  );
}
