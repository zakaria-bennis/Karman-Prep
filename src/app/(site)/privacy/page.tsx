// ============================================================
// Privacy Policy page
// ============================================================

import SitePage from "@/components/site/SitePage";
import LegalFrame from "@/components/site/company/LegalFrame";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";

export const metadata = pageMeta(
  ROUTES.privacy,
  "Karman Prep: Privacy Policy",
  "How Karman collects, uses and protects your personal information, and the rights you have over it."
);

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
          "Check my work: what you write with the pencil in a quiz, and what you type in its calculator, stays in your browser tab. If you press Check my work, we receive a picture of your writing and the lines you typed, use them for that one check, and do not keep them. If your writing suggests that you may be in danger, our team gets an alert with your account, not what you wrote.",
          "Session attendance and scheduling history",
          "Login timestamps and session duration",
          "How you use your account: pages opened, time spent, buttons pressed, questions viewed and the calculator opened. This is product-essential: it paces your practice and shows you, your parent and your tutor how practice is going.",
        ],
      },
      {
        subtitle: "Payment information",
        items: [
          "Billing details are processed entirely by Stripe. Karman never stores or has access to your full credit card number, CVV, or bank account details.",
          "We retain: your Stripe customer ID, subscription tier, subscription status, and billing history for account management.",
        ],
      },
      {
        subtitle: "Communications",
        items: [
          "Email address for transactional emails (receipts, session reminders, progress reports)",
          "Email address for marketing communications (only with your explicit consent)",
          "Support messages sent to Karman",
          "A parent's email address typed in by a student's own tutor, used only to send that parent the tutor's updates after a session",
          "When tutoring sessions are held and, if the tutor has connected Zoom, the transcript of the session, used to write the update to the parents",
        ],
      },
      {
        subtitle: "Automatically collected data",
        items: [
          "Browser type, operating system and device size (phone, tablet or desktop)",
          "Your IP address, used to deliver pages, keep the service secure and tell which cookie rules apply where you are. Our usage records never store it.",
          "Website visits: pages opened, time on each page, sign-up steps, the site that sent you and campaign tags. We keep our own record in our own database; no outside analytics or advertising company receives it.",
          "On the public website we record visits only if you choose Allow all in our cookie note, where we show one. If your browser sends Do Not Track or Global Privacy Control, we record nothing on the public website.",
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
      {
        service: "Anthropic",
        purpose:
          "AI: answers questions typed into the question bar on our home page and questions sent to the after-hours assistant in a tutor's chat. It also checks chat messages before they are delivered, reads uploaded SAT score reports, drafts replies our staff review before sending, and writes the summaries, the homework picks and, from a session's transcript, the update to the parents in a tutor's portal. When a student presses Check my work after missing a math question, it reads the picture of their handwriting, which we send with the question and without the student's name or account. We do not store the text of questions typed into the question bar.",
        link: "https://www.anthropic.com/legal/privacy",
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
      "Account and progress data is retained for as long as your subscription is active.",
      "After cancellation, your data is retained for 90 days to allow reactivation, then deleted.",
      "Payment records are retained for 7 years as required by financial regulations.",
      "Raw usage records (pages, time and buttons) are deleted after 13 months.",
      "We do not keep the pictures of handwriting sent for Check my work. Anthropic states that it deletes what we send within 30 days, except where the law or its safety rules require longer, and that it does not use it to train its AI by default.",
      "Our records of families and schools are kept while you are a customer or in touch with us.",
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
    <SitePage kind="lit" className={`${litFonts} rl-legal`}>
      <LegalFrame
        title="Privacy Policy"
        intro={
          <p>
            Updated December 2026. Questions:{" "}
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
                          <a href={row.link} target="_blank" rel="noopener noreferrer">
                            {row.service}
                          </a>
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
