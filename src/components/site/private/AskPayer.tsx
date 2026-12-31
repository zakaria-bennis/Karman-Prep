// Somebody opened the way on from a family's paid link signed in as another person (family/[token]/start): the
// hours belong to the parent who paid, so they are asked to sign in as that parent.
import { SwitchAccount } from "@/components/parent/SwitchAccount";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { maskEmail } from "@/lib/marketing/mask";
import { PRIVATE_ORDER } from "@/lib/marketing/private-order-copy";

const W = PRIVATE_ORDER.family;

export default function AskPayer({ email, backTo }: { email: string; backTo: string }) {
  return (
    <SitePage kind="lit" bare noTheme className={litFonts}>
      <section className="pg-hero gq rs-page" id="top">
        <div className="mist" aria-hidden="true" />
        <div className="gq-card pp-paid">
          <h1>{W.payer}</h1>
          <p className="pp-sent">{W.payerLine.replace("{email}", maskEmail(email))}</p>
          <SwitchAccount backTo={backTo} className="btn pp-go" />
        </div>
      </section>
    </SitePage>
  );
}
