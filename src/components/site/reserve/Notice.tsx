import Link from "next/link";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import Unpaid from "./Unpaid";
import { RESERVE } from "@/lib/marketing/reserve-copy";

/** One card in place of the form or the payment: why there is nothing to do here, and the way on. */
export default function Notice({
  headline,
  line,
  button,
  href,
}: {
  headline: string;
  line: string;
  button: string;
  href: string;
}) {
  return (
    <SitePage kind="lit" noTheme className={litFonts}>
      <section className="pg-hero gq rs-page" id="top" aria-label={RESERVE.title}>
        <div className="mist" aria-hidden="true" />
        <div className="rs gq-card">
          <div className="rs-step">
            <h1 tabIndex={-1}>{headline}</h1>
            <Unpaid />
            <p className="rs-note">{line}</p>
            <div className="rs-nav">
              <span />
              <Link className="btn" href={href}>
                <span className="lb">{button}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </SitePage>
  );
}
