// The payment page of a Private order (src/lib/private-orders), for both ways in: a package picked on the site,
// where the parent names their student, and the page a family opens from the founder's link, with their own hours,
// discount and first session. The payment itself is the one page every purchase uses (PayStage.tsx).
import { redirect } from "next/navigation";
import { orderPaid, orderReady, type OrderRef } from "@/app/(site)/checkout/private/actions";
import SitePage from "@/components/site/SitePage";
import { planBullets, privatePack } from "@/components/site/deal/pricing-data";
import { litFonts } from "@/components/site/home/fonts";
import Paid from "@/components/site/reserve/Paid";
import PayStage from "@/components/site/reserve/PayStage";
import { money } from "@/components/site/reserve/payBill";
import PayTrouble from "@/components/site/reserve/PayTrouble";
import { ROUTES } from "@/components/site/routes";
import FirstSession from "@/components/site/private/FirstSession";
import { PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import {
  PRIVATE_ORDER as W,
  firstName,
  hoursWords,
  namesOf,
} from "@/lib/marketing/private-order-copy";
import { maskEmail, maskPhone } from "@/lib/marketing/mask";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { SITE } from "@/lib/marketing/site-copy";
import type { OrderPayment } from "@/lib/private-orders/pay";
import { packOf, type Order } from "@/lib/private-orders/store";
import { familyTitle } from "@/lib/private-orders/tell";

export default function OrderPay({
  order: o,
  pay,
  at,
  here,
  next,
  back,
  whose,
}: {
  order: Order;
  pay: OrderPayment;
  /** How the page's own calls name the order. */
  at: OrderRef;
  /** This page's address, to try again. */
  here: string;
  /** Once it is paid. */
  next: string;
  back: string;
  /** Ask whether the hours are for a student or for the payer. */
  whose: boolean;
}) {
  // the page they go on to says it is paid, and picks the call
  if (pay.state === "paid" && o.made_for === "site") redirect(next);
  if (pay.state === "trouble") return <PayTrouble again={here} />;
  const link = o.made_for === "link";
  const pack = packOf(o);
  const name = PRIVATE_PACKAGES.find((p) => p.id === pack)!.name;
  const what = link ? W.family.what.replace("{hours}", hoursWords(o.hours)) : name;
  const amount = money(o.amount_cents);
  const cut = o.list_cents - o.amount_cents;
  const paid = {
    name: "",
    welcome: {
      plan: link ? familyTitle(o) : name,
      cheer: W.paid.cheer,
      line: o.for_self ? W.paid.lineSelf : o.students.length > 1 ? W.paid.lineMany : W.paid.line,
      clearing: W.paid.clearing,
    },
    what,
    amount: money(o.paid_cents ?? o.amount_cents),
    next,
  };
  const shut = pay.state === "over" ? "over" : pay.state === "cohort" ? "cohort" : null;
  return (
    <SitePage kind="lit" bare noTheme className={litFonts}>
      <section className="pg-hero gq rs-page" id="top">
        <div className="mist" aria-hidden="true" />
        {shut ? (
          <div className="gq-card pp-paid">
            <h1>{W.family[shut]}</h1>
            <p className="pp-sent">{W.family[`${shut}Line`]}</p>
            <a className="btn pp-go" href={ROUTES.contact}>
              <span className="lb">{SITE["contact link"]}</span>
            </a>
          </div>
        ) : pay.state === "open" ? (
          <PayStage
            flow="plan"
            settle={orderPaid.bind(null, at)}
            payable={orderReady.bind(null, at)}
            clientSecret={pay.clientSecret}
            tapSecret={pay.tapSecret}
            publishableKey={process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ""}
            back={back}
            title={link ? familyTitle(o) : name}
            what={what}
            amount={amount}
            price={money(o.list_cents)}
            off={
              cut > 0
                ? {
                    label: o.off_percent
                      ? W.family.off.replace("{percent}", String(o.off_percent))
                      : W.family.offAmount,
                    cut: `-${money(cut)}`,
                  }
                : null
            }
            student={
              link
                ? undefined
                : {
                    w: W.who,
                    whose,
                    first: {
                      self: whose && o.for_self,
                      name: o.for_self ? "" : (o.students[0]?.name ?? ""),
                      email: o.for_self ? "" : (o.students[0]?.email ?? ""),
                    },
                  }
            }
            legal={{
              terms: { href: ROUTES.terms, label: SITE["terms link"] },
              privacy: { href: ROUTES.privacy, label: SITE["privacy link"] },
            }}
            later={null}
            includes={
              link
                ? [
                    W.family.for.replace(
                      "{names}",
                      namesOf(o.students.map((s) => firstName(s.name)))
                    ),
                    ...(o.first_session
                      ? [<FirstSession key="first" at={Date.parse(o.first_session)} />]
                      : []),
                  ]
                : planBullets(pack)
            }
            promise={`${privatePack(pack).guarantee}.`}
            email={link ? maskEmail(o.payer_email) : o.payer_email}
            phone={link ? "" : (o.payer_phone ?? "")}
            phoneHint={link && o.payer_phone ? maskPhone(o.payer_phone) : undefined}
            promo={!link}
            whole={link}
            straight={!link}
            notice={pay.retried ? RESERVE.payPage.bankFailed : undefined}
            info={pay.ends}
            paid={paid}
          />
        ) : (
          <Paid {...paid} state={pay.state === "clearing" ? "clearing" : "paid"} />
        )}
      </section>
    </SitePage>
  );
}
