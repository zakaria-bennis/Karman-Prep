// The words every country page shares, in each language it is written in. What is particular to one country
// is in its own file beside this one.
import { FEE_ABROAD, FEES_ABROAD } from "../sat-tests";
import type { Lang } from "./types";

const EN = {
  yours: "Your SAT score",
  wrong: "SAT scores run from 400 to 1600.",
  noScore: "I don't have a score yet",
  plan: "Get your study plan",
  portal: "Go to my portal",
  planFor: (goal: number | null) => (goal ? `Get a study plan for ${goal}` : "Get your study plan"),
  test: "Take the free practice test",
  /** What the checker says beside each rule. */
  meets: "You're there",
  meetsTotal: "Your total is there",
  toGo: (n: number) => `${n} points to go`,
  aim: (name: string, needs: number, score: number) =>
    score < needs
      ? `${name}: ${needs - score} points to go.`
      : `Your total reaches the ${needs} that ${name} asks for. Read the rest of its rule too.`,
  hint: "Tap a university with a score to make it your goal.",
  colleges: "Compare your score with 168 U.S. colleges",
  where: "Test centers",
  cost: "Cost",
  costText: `$${FEE_ABROAD}: $${FEES_ABROAD.register} to register and $${FEES_ABROAD.abroad} for testing outside the United States. Registering late adds $${FEES_ABROAD.late}. College Board lists these fees through June 2027.`,
  id: "What to bring",
  deadlines: (city: string) => `Deadlines in ${city} time`,
  testDay: "SAT",
  registerBy: "Register by",
  noCenter: "No center listed",
  late: (when: string) => `Late, $${FEES_ABROAD.late} more: ${when}`,
  closed: "Registration closed",
  questions: "Questions",
  start: {
    headline: "Find your starting score",
    text: "Take one full-length practice test free, online, in English like the SAT. You'll see your score out of 1600 and the skills that cost you the most points.",
  },
  checked: "Checked on December 24, 2026.",
  find: "Search for a test center",
  other: "Lire cette page en français",
};

const FR: typeof EN = {
  yours: "Votre score au SAT",
  wrong: "Les scores du SAT vont de 400 à 1600.",
  noScore: "Je n'ai pas encore de score",
  plan: "Mon plan d'étude",
  portal: "Aller à mon espace",
  planFor: (goal) => (goal ? `Mon plan d'étude pour ${goal}` : "Mon plan d'étude"),
  test: "Passer le test blanc gratuit",
  meets: "Score atteint",
  meetsTotal: "Total atteint",
  toGo: (n) => `Encore ${n} points`,
  aim: (name, needs, score) =>
    score < needs
      ? `${name} : encore ${needs - score} points.`
      : `Votre total atteint les ${needs} points demandés par ${name}. Lisez aussi le reste de la règle.`,
  hint: "Touchez une université avec un score pour en faire votre objectif.",
  colleges: "Comparer votre score avec 168 universités américaines",
  where: "Centres d'examen",
  cost: "Prix",
  costText: `${FEE_ABROAD} $ : ${FEES_ABROAD.register} $ d'inscription et ${FEES_ABROAD.abroad} $ pour passer le test hors des États-Unis. S'inscrire en retard ajoute ${FEES_ABROAD.late} $. Ces prix sont affichés jusqu'en juin 2027.`,
  id: "À apporter",
  deadlines: (city) => `Dates limites, heure ${city}`,
  testDay: "SAT",
  registerBy: "S'inscrire avant le",
  noCenter: "Aucun centre affiché",
  late: (when) => `En retard, ${FEES_ABROAD.late} $ de plus : ${when}`,
  closed: "Inscriptions fermées",
  questions: "Questions",
  start: {
    headline: "Trouvez votre score de départ",
    text: "Passez un test blanc complet, gratuit, en ligne et en anglais comme le SAT. Vous verrez votre score sur 1600 et les compétences qui vous coûtent le plus de points.",
  },
  checked: "Vérifié le 24 décembre 2026.",
  find: "Chercher un centre d'examen",
  other: "Read this page in English",
};

export const WORDS: Record<Lang, typeof EN> = { en: EN, fr: FR };
export type CountryWords = typeof EN;

/** The page that lists every country (/sat-prep). */
export const HUB = {
  title: "SAT prep outside the United States | Karman Prep",
  description:
    "Taking the SAT from Africa or South Asia? Pick your country to check your score against real university rules, see local deadlines, and take a free practice test.",
  headline: "SAT prep outside the United States",
  lede: "Pick your country to check your score against the universities that take it.",
  same: {
    headline: "The same in every country",
    items: [
      [
        "How much does the SAT cost abroad?",
        `$${FEE_ABROAD}. That's $${FEES_ABROAD.register} to register and $${FEES_ABROAD.abroad} for testing outside the United States. College Board charges in U.S. dollars, so your bank sets the final price in your currency. A few centers, such as some in Hong Kong and Singapore, add $24.`,
      ],
      [
        "When does a deadline really end?",
        "At 11:59 p.m. Eastern Time, which is the next morning in Africa and South Asia. Each country page shows it on your own clock.",
      ],
      [
        "Which ID can I use?",
        "It depends on where you test. Some countries refuse a school ID, and anyone who travels to another country to test needs a passport.",
      ],
      [
        "Can I take it on my phone?",
        "No. You need a Windows or Mac laptop, or an iPad, with College Board's Bluebook app. It needs Windows 11 (24H2), macOS 15 or iPadOS 18, or later. You can ask to borrow a device at least 30 days before the test, but approval isn't certain.",
      ],
    ],
  },
} as const;
