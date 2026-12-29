// The Cookie Policy (founder, 8 November): what karmanprep.com keeps in a visitor's browser, in the
// short plain style of the first-pass draft (.impeccable/mocks/fresh/morning/cookies.html), written to
// match what the site really stores. Update it whenever a cookie or storage key is added; every cookie
// the code sets was listed against src/ on 2026-12-10 (cookies-page.test.ts keeps the list honest).
import SitePage from "@/components/site/SitePage";
import LegalFrame, { type LegalPart } from "@/components/site/company/LegalFrame";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { CONTACT } from "@/lib/marketing/offer";
import { CONSENT_COOKIE } from "@/lib/consent/server";
import ConsentChoice from "@/components/consent/ConsentChoice";

export const metadata = pageMeta(
  ROUTES.cookies,
  "Cookie Policy | Karman Prep",
  "The cookies and browser storage karmanprep.com uses: sign-in, your consent choice, counting visits and your display settings. No advertising cookies."
);

const COOKIES: [string, string][] = [
  [
    "__session, __client_uat and other __clerk cookies",
    "Keep you signed in. Set by Clerk, the service that runs Karman's sign-in, on karmanprep.com. Needed for the account to work.",
  ],
  [
    CONSENT_COOKIE,
    "Remembers your choice in the cookie note: Allow all (we count visits and may replay a session to fix bugs) or Essentials only. Kept so we don't ask again.",
  ],
  [
    "kp-student-invite",
    "Set when you open an invite link from a parent or a school, so the invite is still waiting after you create your account. Lasts one day.",
  ],
  [
    "cal_oauth_state and kp-link-state",
    "Tutors only: a one-time check while a tutor connects a calendar or another account, so the connection cannot be forged. Lasts ten minutes.",
  ],
  [
    "karman_impersonate_role, karman_impersonate_user_id and kp-exam-test",
    "Karman staff only: let an admin see the portal as a given account, to help with support (two hours), or open practice exams on any day to test them (a week).",
  ],
  [
    "kp_site_lock",
    "Only while karmanprep.com asks for a password before launch: remembers that you typed it, for 30 days. It holds a check value, never the password.",
  ],
];

const STORAGE: [string, string][] = [
  [
    "karman-aid",
    "A random id for this device, so we can count visits. Set only after Allow all on the website, or when you sign in.",
  ],
  ["karman-visit", "A random id for the current visit and when it was last active."],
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
  ["karman-motion", "Whether you paused the film on the home page."],
  [
    "karman:known",
    "Your answers to the sign-up questions (who it is for, your SAT date, your score and goal), so a later form does not ask them again.",
  ],
  [
    "karman-theme and the calculator and quiz settings",
    "Your display and calculator settings inside your account.",
  ],
  [
    "karman:claim-seen, karman:pv-sunrise and karman-signin-bounces",
    "Kept only until you close the tab: whether the home page's opening has played, and a guard that stops sign-in from bouncing back and forth.",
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
const UPDATED = "December 28, 2026";

/** The parts of the page, for the contents card (each is a section's heading below). */
const CONTENTS: LegalPart[] = [
  { id: "cookies", title: "1. Cookies" },
  { id: "storage", title: "2. Browser storage" },
  { id: "choices", title: "3. Your choices" },
];

export default function CookiesPage() {
  return (
    <SitePage kind="lit" next="cookies" className={`${litFonts} rl-legal`}>
      <LegalFrame
        title="Cookie Policy"
        intro={
          <>
            <p>Updated {UPDATED}.</p>
            <p>
              karmanprep.com uses a few cookies and small notes in your browser&apos;s own storage.
              None are for advertising, and nothing is shared with outside analytics or advertising
              companies. Questions: <a href={`mailto:${CONTACT.general}`}>{CONTACT.general}</a>.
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
            visit records they label.
          </p>
          <Table rows={STORAGE} />
        </section>

        <section id="choices">
          <h2>{CONTENTS[2].title}</h2>
          <p>
            Clearing your browser&apos;s site data removes all of them. Removing the sign-in cookies
            signs you out. Counting visits and session recording stay off on the website unless you
            allow them, and Do Not Track or Global Privacy Control turns counting off. Inside your
            account, practice and usage are recorded because the product needs them. Change your
            website choice here at any time:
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
