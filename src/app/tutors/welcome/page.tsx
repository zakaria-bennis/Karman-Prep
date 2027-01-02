// /tutors/welcome: Stripe sends a new tutor here after checkout. Once the tutor plan's subscription is active, the
// account becomes an affiliate tutor with its first code, and goes to the portal. Stripe's confirmation can arrive a
// few seconds after the tutor does, so the page checks again by itself for about a minute.
// Checkout also sends an account here when it may not buy the tutor plan (a parent's, a student's with a plan of its
// own, or a Karman tutor's or admin's): the page says which account this is, and offers the three ways on.
// The server decides which of these it is (lib/tutor-affiliate/welcome.ts). The room is the sign-in page's
// (SiteValley, visit="desk"), and the words are section 145 (site-copy-tutor-welcome.ts).

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { z } from "zod";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { ROUTES } from "@/components/site/routes";
import { safeAuth } from "@/lib/auth/dev-auth";
import { CONTACT } from "@/lib/marketing/offer";
import { pairs, section } from "@/lib/marketing/site-copy";
import { TUTOR_WELCOME_FROM_STRIPE, TUTOR_WELCOME_PATH } from "@/lib/tutor-affiliate/buyer";
import { CHECKS, CHECK_SECONDS, tutorWelcome } from "@/lib/tutor-affiliate/welcome";
import Checking from "./Checking";
import { LeaveButton, Leaving, Stuck } from "./Leaving";

export const metadata: Metadata = { title: "Your tutor plan" };
export const dynamic = "force-dynamic";

const querySchema = z.object({
  /** Stripe's return address carries it (buyer.ts). It only chooses words. */
  from: z.literal("stripe").optional().catch(undefined),
  /** /billing sends a tutor on here when the payment page broke. It only chooses words. */
  said: z.literal("checkout-failed").optional().catch(undefined),
  try: z.coerce.number().int().min(0).max(CHECKS).catch(0),
});

const after = (page: string, next: string) => `${page}?redirect_url=${encodeURIComponent(next)}`;
/** Signed in or up, a tutor goes on to pay for the plan. One who has it already lands on their billing page. */
const PAY = `${ROUTES.checkout}?plan=tutor-affiliate`;

const ARROW = (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M3 10h13M11 5l5 5-5 5" />
  </svg>
);

/** The words, with the account's email in bold in its place. */
function withEmail(words: string, email: ReactNode) {
  const [before, rest] = words.split("{email}");
  if (rest === undefined) return words;
  return (
    <>
      {before}
      {email}
      {rest}
    </>
  );
}

/** A choice's own two lines: what it does, and what to know first. A phone's button says only the first. */
function Lines({ of }: { of: string }) {
  const [[title, note]] = pairs(of);
  return (
    <span>
      {title}
      <small>{note}</small>
    </span>
  );
}

/** On a phone, what to know first stands under its button (welcome.css). */
const Note = ({ of }: { of: string }) => <p className="tw-note">{pairs(of)[0][1]}</p>;

export default async function TutorWelcomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = querySchema.parse(await searchParams);
  const here = query.from ? TUTOR_WELCOME_FROM_STRIPE : TUTOR_WELCOME_PATH;
  const { userId } = await safeAuth();
  if (!userId) redirect(after(ROUTES.signIn, here));
  const found = await tutorWelcome(userId, { fromStripe: !!query.from, checks: query.try });
  if (found.state === "open") redirect("/tutor");

  const words = section(145);
  // no plan, because the payment page never opened: one more try, rather than "we don't see your plan"
  const failed = found.state === "late" && !!query.said;
  const busy = words.leaving;
  const email =
    "email" in found && found.email ? (
      <b>{found.email}</b>
    ) : found.state === "late" ? (
      words["no email"].toLowerCase()
    ) : (
      words["no email"]
    );
  const help = (
    <a className="tw-link" href={ROUTES.contact}>
      {words["help link"]}
    </a>
  );

  return (
    <Leaving>
      <SitePage
        kind="lit"
        visit="desk"
        bare
        className={`${litFonts} tw-page`}
        corner={
          found.state === "missing" ? null : (
            <LeaveButton className="tw-out" busy={busy}>
              {words["sign out"]}
            </LeaveButton>
          )
        }
      >
        {/* a change that comes by itself (no plan after a minute) is read out */}
        <section className="tw" aria-live={found.state === "refused" ? undefined : "polite"}>
          <div className="tw-in">
            <h1>
              {
                words[
                  `${failed ? "failed" : found.state === "refused" ? found.as : found.state} headline`
                ]
              }
            </h1>
            <p>
              {failed
                ? words["failed text"].replace("{billing}", CONTACT.billing)
                : withEmail(words[`${found.state} text`], email)}
            </p>
            {found.state === "refused" ? (
              <div className="tw-ways">
                <LeaveButton
                  className="tw-way tw-main"
                  to={after(ROUTES.signUp, PAY)}
                  busy={busy}
                  end={ARROW}
                >
                  <Lines of={words.create} />
                </LeaveButton>
                <Note of={words.create} />
                <LeaveButton
                  className="tw-way"
                  to={after(ROUTES.signIn, PAY)}
                  busy={busy}
                  end={ARROW}
                >
                  <Lines of={words["have one"]} />
                </LeaveButton>
                <Note of={words["have one"]} />
                <a className="tw-way" href={ROUTES.portal}>
                  <Lines of={words[`${found.as} portal`]} />
                  {ARROW}
                </a>
                <Note of={words[`${found.as} portal`]} />
              </div>
            ) : found.state === "confirming" ? (
              <>
                <Checking href={here} from={query.try} checks={CHECKS} seconds={CHECK_SECONDS} />
                <noscript>
                  <meta
                    httpEquiv="refresh"
                    content={`${CHECK_SECONDS};url=${here}&try=${query.try + 1}`}
                  />
                </noscript>
              </>
            ) : failed ? (
              <>
                <a className="tw-go tw-main" href={PAY}>
                  {words["failed button"]}
                  {ARROW}
                </a>
                <div className="tw-links">{help}</div>
              </>
            ) : found.state === "late" ? (
              <>
                {/* back from Stripe, one more check, keeping these words for someone who has paid */}
                <a
                  className="tw-go tw-main"
                  href={query.from ? `${here}&try=${CHECKS}` : TUTOR_WELCOME_PATH}
                >
                  {words["late button"]}
                  {ARROW}
                </a>
                <div className="tw-links">
                  {help}
                  <a className="tw-link" href={ROUTES.tutors}>
                    {words["unpaid link"]}
                  </a>
                </div>
              </>
            ) : (
              <>
                {/* still signed in, with no record of the account: signing in again starts with signing out */}
                <LeaveButton
                  className="tw-go tw-main"
                  to={after(ROUTES.signIn, here)}
                  busy={busy}
                  end={ARROW}
                >
                  <span>{words["missing button"]}</span>
                </LeaveButton>
                <div className="tw-links">{help}</div>
              </>
            )}
            <Stuck words={words.stuck} />
          </div>
        </section>
      </SitePage>
    </Leaving>
  );
}
