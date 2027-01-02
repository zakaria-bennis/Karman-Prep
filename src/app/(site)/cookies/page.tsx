// The Cookie Policy (founder, 8 November): what karmanprep.com keeps in a visitor's browser, in the
// short plain style of the first-pass draft (.impeccable/mocks/fresh/morning/cookies.html), written to
// match what the site really stores. Update it whenever a cookie or storage key is added.
import { AGREED_COOKIE, POSTHOG, onPublicPages } from "@/lib/posthog/rules";
import SitePage from "@/components/site/SitePage";
import LegalFrame, { type LegalPart } from "@/components/site/company/LegalFrame";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { CONTACT } from "@/lib/marketing/offer";
import { CONSENT_COOKIE } from "@/lib/consent/server";
import ConsentChoice from "@/components/consent/ConsentChoice";
import "../styles/more-wide.css";
import "../styles/legal-wide.css";

export const metadata = pageMeta(
  ROUTES.cookies,
  "Cookie Policy | Karman Prep",
  "The cookies and browser storage karmanprep.com uses: sign-in, your consent choice, counting visits and your display settings. No advertising cookies."
);

/** PostHog is named exactly when it may run (lib/posthog/rules.ts). */
const named = onPublicPages(POSTHOG);

const COOKIES: [string, string][] = [
  [
    "__session, __client_uat and other __clerk cookies",
    "Keep you signed in. Set by Clerk, the service that runs Karman's sign-in, on karmanprep.com. Needed for the account to work.",
  ],
  [
    CONSENT_COOKIE,
    "Remembers your choice in the cookie note: Allow all (we count visits and may replay a session to fix bugs) or Essentials only. Kept so we don't ask again.",
  ],
  ...(named
    ? ([[AGREED_COOKIE, "Remembers that Allow all was pressed on a note that named PostHog."]] as [
        string,
        string,
      ][])
    : []),
];

const STORAGE: [string, string][] = [
  [
    "karman-aid",
    "A random id for this device, so we can count visits. Set only on the public website, and never after Essentials only.",
  ],
  ["karman-visit", "A random id for the current visit and when it was last active."],
  ...(named
    ? ([
        [
          "Names that begin with ph_",
          "A random id and settings for PostHog. Set only after Allow all. Removed when you choose Essentials only.",
        ],
      ] as [string, string][])
    : []),
  ["karman-site-theme", "Your light or dark choice on the website, if you picked one."],
  ["karman-portal-mode", "Your light or dark choice in the portal, copied from your account."],
  [
    "karman-apply",
    "Your answers while you fill in an application to teach, so a refresh doesn't lose them. Gone when you send it or close the tab.",
  ],
  [
    "karman-call",
    "What you type and the time you pick while you book a free call, so a refresh doesn't lose them. Gone when you send it or close the tab.",
  ],
  [
    "karman:finder, karman:known, karman-contact, karman-reserve and karman-class",
    "Your answers while you build a plan, write to us or reserve a seat, so nothing is asked twice. When you sign out they go, or open again only for your account.",
  ],
  [
    "karman:whose",
    "Your account's random id, so those answers are never shown to the next person.",
  ],
  ["karman-motion", "Whether you paused the film on the home page."],
  [
    "karman-theme and the calculator and quiz settings",
    "Your display and calculator settings inside your account.",
  ],
];

function Table({ rows }: { rows: [string, string][] }) {
  return (
    <dl>
      {rows.map(([name, what]) => (
        <div key={name}>
          <dt>
            <code>{name}</code>
          </dt>
          <dd>{what}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The day these words last changed. Change it with them. */
const UPDATED = "December 30, 2026";

/** The parts of the page, for the contents card (each is a section's heading below). */
const CONTENTS: LegalPart[] = [
  { id: "cookies", title: "1. Cookies" },
  { id: "storage", title: "2. Browser storage" },
  { id: "choices", title: "3. Your choices" },
];

export default function CookiesPage() {
  return (
    <SitePage kind="lit" next="cookies" className={`${litFonts} rl-legal tight`}>
      <LegalFrame
        title="Cookie Policy"
        intro={
          <>
            <p>Updated {UPDATED}.</p>
            <p>
              karmanprep.com uses a few cookies and small notes in your browser&apos;s own storage.{" "}
              {named
                ? "None are for advertising. One outside company, PostHog, receives a record of your visit, and only if you choose Allow all."
                : "None are for advertising, and nothing is shared with outside analytics or advertising companies."}{" "}
              Questions: <a href={`mailto:${CONTACT.general}`}>{CONTACT.general}</a>.
            </p>
          </>
        }
        contents={CONTENTS}
      >
        <section id="cookies">
          <h2>{CONTENTS[0].title}</h2>
          <Table rows={COOKIES} />
          <p>
            Our payment pages use a form from Stripe. On those pages Stripe sets its own cookies on
            karmanprep.com, <code>__stripe_mid</code> and <code>__stripe_sid</code>, to catch fraud,
            under Stripe&apos;s policy.
          </p>
        </section>

        <section id="storage">
          <h2>{CONTENTS[1].title}</h2>
          <p>
            These stay on your device. Only the two visit ids are ever sent to Karman, with the
            visit records they label{named ? ", and PostHog's own id to PostHog" : ""}.
          </p>
          <Table rows={STORAGE} />
        </section>

        <section id="choices">
          <h2>{CONTENTS[2].title}</h2>
          <p>
            Clearing your browser&apos;s site data removes all of them. Removing the sign-in cookies
            signs you out. Essentials only turns counting off everywhere, on the website and in your
            account, and removes the two visit ids. Do Not Track and Global Privacy Control turn
            counting off too. The answers you give in practice are still saved, because the program
            is built from them. Change your choice here at any time:
          </p>
          <ConsentChoice />
          <p>
            More on how we handle your information: <a href={ROUTES.privacy}>Privacy Policy</a>.
          </p>
        </section>
      </LegalFrame>
    </SitePage>
  );
}
