// ============================================================
// Privacy Policy page
// ============================================================

import { FILES_DAYS, UNSENT_DAYS } from "@/lib/apply/rules";
import { POSTHOG, onPublicPages } from "@/lib/posthog/rules";
import SitePage from "@/components/site/SitePage";
import LegalFrame from "@/components/site/company/LegalFrame";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";

export const metadata = pageMeta(
  ROUTES.privacy,
  "Privacy Policy | Karman Prep",
  "How Karman collects, uses and protects your personal information, and the rights you have over it."
);

/** PostHog is named exactly when it may run (lib/posthog/rules.ts). */
const named = onPublicPages(POSTHOG);

const SECTIONS = [
  {
    id: "overview",
    title: "1. Overview",
    content: `Karman ("we", "us", "our") operates karmanprep.com and the Karman tutoring platform. This Privacy Policy explains what personal information we collect, how we use it, and your rights regarding that information. We are committed to protecting student and family privacy and comply with applicable U.S. privacy laws including CCPA.`,
  },
  {
    id: "what-we-collect",
    title: "2. Information We Collect",
    content: null,
    subsections: [
      {
        subtitle: "Account information",
        items: [
          "Name and email address (provided at sign-up)",
          "Password (stored securely and hashed by Clerk, never visible to Karman)",
          "Role (student, parent, or tutor)",
          "SAT test date (optional, provided during onboarding)",
        ],
      },
      {
        subtitle: "Platform activity",
        items: [
          "Diagnostic assessment answers and scores",
          "Practice quiz responses and concept progress",
          "What you write, type, say or photograph when you ask for help with a question",
          "Short notes on the skills you are working on, drawn from your practice, your questions and your sessions",
          "Session attendance and scheduling history",
          "Login timestamps and session duration",
          "Your practice: the questions you answer, your answers, your time on them and your scores. The program cannot work without this. It paces your practice and shows you, your parent and your tutor how it is going.",
          "How often each part of the portals is opened and for how long. This is kept only as totals for each day, with nobody's name or account on it. Students who come through a school are left out.",
        ],
      },
      {
        subtitle: "Payment information",
        items: [
          "Billing details are processed entirely by Stripe. Karman never stores or has access to your full credit card number, CVV, or bank account details.",
          "We retain: your Stripe customer ID, subscription tier, subscription status, and billing history for account management.",
          "When a free trial starts, we also keep a coded form of the card or payment account, never its number, so each one gets one free trial of each plan. It stays with our payment records, even after an account is deleted.",
        ],
      },
      {
        subtitle: "Communications",
        items: [
          "Email address for transactional emails (receipts, session reminders, progress reports)",
          "Email address for marketing communications (only with your explicit consent)",
          "Support messages sent to Karman",
          "A parent's email address typed in by a student's own tutor, used only to send that parent the tutor's updates after a session",
          "If you apply to teach at Karman: your name, email and phone, your answers, your resume, your SAT score report, and the two videos of you teaching, which show your face and your voice. They are kept in private storage that only Karman's admins can open, and used only to decide on your application.",
          "When tutoring sessions are held and, if the tutor has connected Zoom, the transcript of the session, used to write the update to the parents",
        ],
      },
      {
        subtitle: "Automatically collected data",
        items: [
          "Browser type, operating system and device size (phone, tablet or desktop)",
          "The time zone of your device, kept with your account so that emails and study days come at the right local time.",
          "Your IP address, used to deliver pages, keep the service secure and tell which cookie rules apply where you are. Our usage records never store it.",
          "Website visits: the pages opened, time on each page, each step of our sign-up questions, the site that sent you and campaign tags. When you have an account, your visits and steps such as starting a first test or a payment are linked to it. We keep this in our own database." +
            (named ? "" : " No outside analytics or advertising company receives it."),
          "In New York, California, the European Union and the United Kingdom we record this only after you choose Allow all in our cookie note. Elsewhere we record it until you choose Essentials only on our Cookie Policy page.",
          "If you choose Essentials only, or your browser sends Do Not Track or Global Privacy Control, we record none of it, on the website or inside your account.",
          ...(named
            ? [
                "Only if you choose Allow all: PostHog, a company that works for us, records how our public website is used: the pages opened, the steps of a form reached, and errors. On our information pages it also records the kind of button pressed and a replay of the visit. Everything you type is hidden, and so are names, emails, messages and pictures. It is given no name, no email and none of your sign-up answers, only a random id.",
                "Your portal, quizzes and exams are never recorded this way. Choose Essentials only on the Cookie Policy page at any time: recording stops at once and the random id is removed from your browser.",
              ]
            : []),
          "Error logs (via Sentry) to identify and fix technical issues, and, only if you choose Allow all, a replay of a session with everything you type hidden",
        ],
      },
    ],
  },
  {
    id: "how-we-use",
    title: "3. How We Use Your Information",
    content: null,
    list: [
      "Create and manage your Karman account",
      "Personalize your diagnostic results and study path",
      "Deliver and schedule tutoring sessions",
      "Provide study help, safety checks and progress updates, some of it with AI",
      "Alert our team when something a student sends us suggests they may be in danger",
      "Send transactional emails (receipts, reminders, progress reports)",
      "Send marketing emails (only if you opted in; unsubscribe at any time)",
      "Process payments and manage your subscription via Stripe",
      "Monitor platform performance and fix technical issues",
      "Analyze how the platform is used to improve it for all students, including the algorithms that choose questions and pace timed practice",
      "Show a student's parent and tutor how practice is going",
      "Keep a record of the families, students and schools we talk to, so we can answer questions and follow up",
      "Comply with legal obligations",
    ],
  },
  {
    id: "third-parties",
    title: "4. Third-Party Services",
    content:
      "We share minimal data with the following trusted third-party services, each bound by their own privacy policies:",
    table: [
      {
        service: "Clerk",
        purpose: "Authentication: handles sign-in, sign-up, and password security",
        link: "https://clerk.com/privacy",
      },
      {
        service: "Stripe",
        purpose: "Payments: processes all subscription billing and payouts",
        link: "https://stripe.com/privacy",
      },
      {
        service: "Supabase",
        purpose:
          "Database: stores account data, progress, and diagnostic results on encrypted servers",
        link: "https://supabase.com/privacy",
      },
      {
        service: "Zoom",
        purpose:
          "Video: runs live classes and tutoring sessions, and gives us a session's transcript when the tutor has connected Zoom",
        link: "https://www.zoom.com/en/trust/privacy/privacy-statement/",
      },
      {
        service: "Resend",
        purpose: "Email delivery: sends transactional and marketing emails",
        link: "https://resend.com/legal/privacy-policy",
      },
      {
        service: "Sentry",
        purpose: "Error monitoring: captures anonymized crash reports to fix platform bugs",
        link: "https://sentry.io/privacy/",
      },
      ...(named
        ? [
            {
              service: "PostHog",
              purpose:
                "Website use: shows us where our public pages are hard to use and what breaks, only for people who choose Allow all. Its servers for us are in the United States",
              link: "https://posthog.com/privacy",
            },
          ]
        : []),
      // a kind of company, not a name: that is all the law asks for (founder, 2026-12-24)
      {
        service: "AI providers",
        purpose:
          "AI: help us answer questions, check work, write new practice questions, turn speech into text and back, review messages and prepare updates. They are sent what visitors, students, families and tutors write to us, and the practice answers and skill notes that go with a student's question",
        link: null,
      },
    ],
  },
  {
    id: "records",
    title: "5. Our Records of Families and Schools",
    content: null,
    list: [
      "We keep a record of everyone who contacts us, signs up or buys from us: name, email, what they asked about, the answers on our forms, their plan and payments, and notes our staff write to follow up.",
      "We use it only to answer questions, run our programs and follow up with families. Only Karman administrators can see it.",
      "For students we keep only what we need to run their account and contact their family.",
      "We never sell personal data, never share it for advertising and never track you on other websites.",
    ],
  },
  {
    id: "data-retention",
    title: "6. Data Retention",
    content: null,
    list: [
      "Account and progress data is kept while your account exists, also after you cancel a plan. Ask us to delete your account at any time and we delete it.",
      "Payment records are retained for 7 years as required by financial regulations.",
      "Records of website visits are deleted after 13 months. After that only daily and weekly totals remain, with no person in them.",
      ...(named
        ? [
            "Replays held by PostHog are deleted after 30 days. Its other records are deleted after one year.",
          ]
        : []),
      "We do not keep voice recordings or pictures of handwriting after we answer you. Our AI providers may hold them for a limited time.",
      "Our records of families and schools are kept while you are a customer or in touch with us.",
      `The videos, score report and resume of an application to teach are deleted ${FILES_DAYS} days after we decide on it. An application you never send is deleted ${UNSENT_DAYS} days after your last change. Ask us at any time and we delete everything sooner.`,
      "You may request earlier deletion at any time. See Your Rights below.",
    ],
  },
  {
    id: "your-rights",
    title: "7. Your Rights",
    content: "You have the following rights regarding your personal information:",
    list: [
      "Access: request a copy of the personal data we hold about you",
      "Correction: request that we correct inaccurate or incomplete data",
      "Deletion: request that we delete your personal data (subject to legal retention requirements)",
      "Portability: request your data in a machine-readable format",
      "Opt-out of marketing emails: use the unsubscribe link in any email or email privacy@karmanprep.com",
      "California residents (CCPA): you have the right to know what data we sell (we do not sell personal data) and to opt out of any future sale",
    ],
  },
  {
    id: "children",
    title: "8. Children's Privacy",
    content: `The Karman platform is designed for students age 13 and older. We do not knowingly collect personal information from children under 13. If a parent or guardian believes their child under 13 has created an account, please contact us at privacy@karmanprep.com and we will promptly delete the account. For students between 13 and 17, we encourage parental involvement and offer parent dashboard accounts.`,
  },
  {
    id: "security",
    title: "9. Security",
    content: `We use industry-standard security measures including encrypted data transmission (HTTPS/TLS), encrypted data storage via Supabase, row-level security policies that ensure users can only access their own data, and third-party authentication management via Clerk. No system is 100% secure. If you believe your account has been compromised, contact privacy@karmanprep.com immediately.`,
  },
  {
    id: "changes",
    title: "10. Changes to This Policy",
    content: `We may update this Privacy Policy from time to time. We will notify you by email at least 14 days before any material changes take effect. Continued use of the platform after that date constitutes acceptance of the updated policy.`,
  },
  {
    id: "contact",
    title: "11. Contact",
    content: `For any privacy-related questions, requests, or concerns, email privacy@karmanprep.com. We respond within 5 business days.`,
  },
];

export default function PrivacyPage() {
  return (
    <SitePage kind="lit" next="privacy" className={`${litFonts} rl-legal`}>
      <LegalFrame
        title="Privacy Policy"
        intro={
          <p>
            Updated January 2027. Questions:{" "}
            <a href="mailto:privacy@karmanprep.com">privacy@karmanprep.com</a>
          </p>
        }
        contents={SECTIONS}
      >
        {SECTIONS.map((section) => (
          <section key={section.id} id={section.id}>
            <h2>{section.title}</h2>

            {section.content && <p>{section.content}</p>}

            {/* Subsections (for What We Collect) */}
            {"subsections" in section && section.subsections && (
              <div>
                {section.subsections.map((sub) => (
                  <div key={sub.subtitle}>
                    <p>{sub.subtitle}</p>
                    <ul>
                      {sub.items.map((item, i) => (
                        <li key={i}>
                          <span />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            {/* Simple bullet list */}
            {"list" in section && section.list && (
              <ul>
                {section.list.map((item, i) => (
                  <li key={i}>
                    <span />
                    {item}
                  </li>
                ))}
              </ul>
            )}

            {/* Third-party table */}
            {"table" in section && section.table && (
              <div>
                <table>
                  <thead>
                    <tr>
                      <th>Service</th>
                      <th>Purpose</th>
                    </tr>
                  </thead>
                  <tbody>
                    {section.table.map((row) => (
                      <tr key={row.service}>
                        <td>
                          {row.link ? (
                            <a href={row.link} target="_blank" rel="noopener noreferrer">
                              {row.service}
                            </a>
                          ) : (
                            row.service
                          )}
                        </td>
                        <td>{row.purpose}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}

        <div>
          <a href="/terms">Terms of Service</a>
          <a href="/refunds">Refund Policy</a>
          <a href="/guarantee">Score Guarantee</a>
        </div>
      </LegalFrame>
    </SitePage>
  );
}
