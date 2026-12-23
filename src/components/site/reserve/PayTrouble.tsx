// Stripe could not be asked about a payment, often just after it was made. The buyer is told not to pay
// again, and given one way to look again: never the Pricing or Reserve page, which reads as "it didn't
// work". Words: reserve-copy.ts (payPage.trouble).
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { RESERVE } from "@/lib/marketing/reserve-copy";

const W = RESERVE.payPage.trouble;

export default function PayTrouble({ again }: { again: string }) {
  return (
    <SitePage kind="lit" bare noTheme className={litFonts}>
      <section className="pg-hero gq rs-page" id="top">
        <div className="mist" aria-hidden="true" />
        <div className="gq-card pp-paid" role="status">
          <h1>{W.title}</h1>
          <p className="pp-sent">{W.line}</p>
          <a className="btn pp-go" href={again}>
            <span className="lb">{W.again}</span>
          </a>
        </div>
      </section>
    </SitePage>
  );
}
