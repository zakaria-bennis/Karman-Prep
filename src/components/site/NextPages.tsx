// The last thing on a page before the footer: the two pages that follow on from this one, so nobody reaches
// the end with nowhere to go (founder, 2026-12-24: pages ended in a dead end, and he does not want one long
// page either). Two quiet links, never the yellow button: that stays the page's own action. Words:
// site-copy.ts, section 132. Styles: foot.css (.nx).
import { pairs, section } from "@/lib/marketing/site-copy";
import { Arrow } from "./parts";
import { ROUTES } from "./routes";

type To =
  | "program"
  | "private"
  | "pricing"
  | "guarantee"
  | "about"
  | "research"
  | "faq"
  | "contact"
  | "tutors"
  | "teach"
  | "privacy"
  | "refunds"
  | "cookies";

/** Each page, and the two it leads on to: the next question its reader is likely to have. */
export const NEXT = {
  program: ["guarantee", "pricing"],
  private: ["guarantee", "about"],
  pricing: ["guarantee", "faq"],
  guarantee: ["program", "faq"],
  about: ["research", "teach"],
  research: ["program", "about"],
  freeTest: ["program", "faq"],
  collegeScores: ["program", "guarantee"],
  satPrep: ["research", "faq"],
  country: ["research", "faq"],
  guide: ["about", "faq"],
  state: ["guarantee", "program"],
  faq: ["pricing", "contact"],
  contact: ["pricing", "about"],
  schools: ["research", "faq"],
  tutors: ["teach", "research"],
  teach: ["about", "tutors"],
  terms: ["refunds", "privacy"],
  refunds: ["guarantee", "contact"],
  privacy: ["cookies", "contact"],
  cookies: ["privacy", "contact"],
  credits: ["about", "research"],
} as const satisfies Record<string, readonly [To, To]>;

export type NextFrom = keyof typeof NEXT;

export default function NextPages({ from }: { from: NextFrom }) {
  const words = section(132);
  return (
    <nav className="nx" aria-label={words.label}>
      {NEXT[from].map((to) => {
        const [title, line] = pairs(words[to])[0];
        return (
          <a key={to} href={ROUTES[to]}>
            <b>
              {title}
              <Arrow />
            </b>
            <span>{line}</span>
          </a>
        );
      })}
    </nav>
  );
}
