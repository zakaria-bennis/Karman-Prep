// An address that doesn't exist: Karman the fox adrift in a spacesuit, looking puzzled, with the stars
// sliding past him (components/lost/Adrift.tsx, the screen every missing or failed page shares). Shown for a
// marketing page that calls notFound() and, through [...missing]/page.tsx, for any address that matches no
// page. It is drawn whole on the server, so it needs no scripts.
import Adrift from "@/components/lost/Adrift";
import { Sky, SpaceFox } from "@/components/lost/scene";
import { hanken } from "@/components/site/hanken-font";
import { litFonts } from "@/components/site/home/fonts";
import { ROUTES } from "@/components/site/routes";
import { SITE } from "@/lib/marketing/site-copy";

export default function NotFound() {
  return (
    <Adrift
      className={`${hanken.variable} ${litFonts}`}
      title={SITE["not found title"]}
      text={SITE["not found text"]}
      home={SITE["not found home"]}
      sky={<Sky />}
      fox={<SpaceFox />}
    >
      <a className="sp-go" href={ROUTES.home}>
        {SITE["not found home"]}
      </a>
    </Adrift>
  );
}
