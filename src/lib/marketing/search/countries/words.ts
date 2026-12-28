// The words every country page shares, in each language it is written in. What is particular to one country
// is in its own file beside this one.
import { nextGoal, pointsTo, reachOf, usd, whoIs, type Field, type Program } from "../programs";
import { FEE_ABROAD, FEES_ABROAD } from "../sat-tests";
import { AR } from "./words.ar";
import { BN } from "./words.bn";
import { HI } from "./words.hi";
import { IT } from "./words.it";
import { TR } from "./words.tr";
import { KO } from "./words.ko";
import { UR } from "./words.ur";
import { VI } from "./words.vi";
import { ZH } from "./words.zh";
import { finished, type Lang } from "./languages";

const dollars = (n: number) => `${n.toLocaleString("fr-FR").replace(/\s/g, "\u00a0")}\u00a0$`;

const EN = {
  yours: "Your SAT score",
  wrong: "SAT scores run from 400 to 1600.",
  noScore: "I don't have a score yet",
  plan: "Get your study plan",
  portal: "Go to my portal",
  planFor: (goal: number | null) => (goal ? `Get a study plan for ${goal}` : "Get your study plan"),
  test: "Take the free practice test",
  colleges: "See the average score at 168 U.S. colleges",

  /** The score picker. */
  study: "What do you want to study?",
  fields: {
    computing: "Computing",
    engineering: "Engineering",
    business: "Business",
    science: "Science",
    nursing: "Nursing and pharmacy",
    aid: "Full financial aid",
  } as Record<Field, string>,
  /** Between a university and its country. */
  comma: ", ",
  lands: { lebanon: "Lebanon", italy: "Italy", saudi: "Saudi Arabia", hongkong: "Hong Kong" },
  programNames: {} as Record<string, string>,
  number: (p: Program) =>
    p.range
      ? `${p.range[0]}–${p.range[1]}`
      : p.least
        ? `${p.least} or more`
        : p.cut
          ? `${p.cut} cutoff`
          : `${p.average} average`,
  also: {
    aub: "This is the minimum for early, merit admission: apply by October 31, with the October SAT at the latest. Regular admission has no published minimum. With an American-style diploma you apply to the freshman year instead, where the early minimum is 1100. It counts your best section scores from different dates.",
    bocconi:
      "You need at least 520 in each section, from the same date. The math and AI degree asks for 600 in Math.",
    kfupm:
      "The 1350 has to come from one test date. You also have to pass its own math test, and 1350 doesn't guarantee a place.",
    ap3: "This is for students who apply with AP exams: the score, plus three APs at grade 5. The university calls it an expected lower limit.",
  },
  /** What is only true until a day, beside the line above. */
  alsoNow: {
    kfupm: {
      text: "Applications for 2027 are open only from February 1 to 11, so you need the score before the March SAT.",
      until: "2027-02-11",
    },
  } as Partial<Record<NonNullable<Program["also"]>, { text: string; until: string }>>,
  readAt: (at: string) => `Read it on ${at}'s page`,
  aim: (p: Program, score: number) => {
    const goal = nextGoal(p, score);
    const who = whoIs(p, p.name);
    if (score < reachOf(p)) {
      const gap = pointsTo(reachOf(p), score);
      return p.range
        ? `${who}: ${gap} points to the start of its range.`
        : `${who}: ${gap} points to go.`;
    }
    if (goal) return `${who}: you're in the range. ${goal - score} more points reach its top.`;
    return p.range
      ? `${who}: you're above the range.`
      : `${who}: your total reaches ${reachOf(p)}.`;
  },
  reached: (n: number, all: number, gap: number) =>
    n
      ? `Your score reaches ${n} of these ${all}. ${gap ? `The next one is ${gap} points away. ` : ""}Tap one to make it your goal.`
      : `The closest of these is ${gap} points away. Tap one to make it your goal.`,
  how: "Each bar is the middle half of the students a program admitted: a quarter scored below it and a quarter above. Universities count only the students who sent a score. A bar with no end starts at a minimum the university publishes. Tap one to see what it applies to.",
  howAid:
    "These colleges say they meet the full financial need of every student they admit, from any country. Each bar is the middle half of the students who sent a score. Each college works out your need itself and has its own deadline. Brown only helps students who ask for aid when they apply.",

  /** What a score is worth. */
  worth: "What your score is worth",
  worthText:
    "These two U.S. universities publish what an SAT score pays an international student. You're considered when you apply, with no extra form.",
  year: (n: number) => (n ? `${usd(n)} a year` : "Not yet"),
  yearShort: usd,
  step: (gap: number, n: number) => `${gap} more points: ${usd(n)} a year`,
  topped: "The top of its table",
  base: "Grades alone",
  tier: (from: number) => `${from}+`,
  awardColumns: ["SAT", "A year"],
  mississippi:
    "For grades of 3.5 to 3.74 on the U.S. scale, in 2026-27, for up to four years. Those grades earn $9,500 with no score, and you get whichever is higher. From 3.75, grades alone pay $12,000 or more.",
  alabama:
    "For grades of 3.5 or more on the U.S. scale, and one test date. College Board has to send your official score. These are the amounts for fall 2027. Its priority deadline was December 4, 2026, and after that it depends on the money left.",
  money: "More money to know about",

  where: "Test centers",
  cost: "Paying for it",
  costText: `The SAT costs $${FEE_ABROAD} here: $${FEES_ABROAD.register} to register and $${FEES_ABROAD.abroad} for testing outside the United States. Registering late adds $${FEES_ABROAD.late}. College Board lists these fees through June 2027.`,
  id: "What to bring",
  testDay: "SAT",
  registerBy: (city: string) => `Register by, ${city} time`,
  clash: "What else is on",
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
};

const FR: typeof EN = {
  yours: "Votre score au SAT",
  wrong: "Les scores du SAT vont de 400 à 1600.",
  noScore: "Je n'ai pas encore de score",
  plan: "Mon plan d'étude",
  portal: "Aller à mon espace",
  planFor: (goal) => (goal ? `Mon plan d'étude pour ${goal}` : "Mon plan d'étude"),
  test: "Passer le test blanc gratuit",
  colleges: "Voir le score moyen de 168 universités américaines",

  study: "Que voulez-vous étudier ?",
  fields: {
    computing: "Informatique",
    engineering: "Ingénierie",
    business: "Commerce et gestion",
    science: "Sciences",
    nursing: "Soins infirmiers et pharmacie",
    aid: "Aide financière complète",
  },
  comma: ", ",
  lands: {
    lebanon: "Liban",
    italy: "Italie",
    saudi: "Arabie saoudite",
    hongkong: "Hong Kong",
  },
  programNames: {
    "Every major": "Toutes les filières",
    "SAT admission": "Admission par le SAT",
    "Economics and business": "Économie et gestion",
    Engineering: "Ingénierie",
    Business: "Commerce et gestion",
    Biology: "Biologie",
    Nursing: "Soins infirmiers",
    Pharmacy: "Pharmacie",
    Science: "Sciences",
  },
  number: (p) =>
    p.range
      ? `${p.range[0]}–${p.range[1]}`
      : p.least
        ? `${p.least} ou plus`
        : p.cut
          ? `seuil ${p.cut}`
          : `moyenne ${p.average}`,
  also: {
    aub: "C'est le minimum pour l'admission anticipée, au mérite : dossier avant le 31 octobre, avec le SAT d'octobre au plus tard. L'admission ordinaire n'a pas de minimum publié. L'université retient votre meilleur score dans chaque section, même à des dates différentes.",
    bocconi:
      "Il faut au moins 520 dans chaque section, à la même date. La licence de mathématiques et d'IA demande 600 en maths.",
    kfupm:
      "Les 1350 points doivent venir d'une seule date. Il faut aussi réussir son test de mathématiques, et 1350 ne garantit pas une place.",
    ap3: "C'est pour les étudiants qui postulent avec des examens AP : ce score, plus trois AP notés 5. L'université parle d'une limite basse attendue.",
  },
  alsoNow: {
    kfupm: {
      text: "Les demandes pour 2027 sont ouvertes seulement du 1er au 11 février : il faut donc le score avant le SAT de mars.",
      until: "2027-02-11",
    },
  },
  readAt: (at) => `Lire la page de l'université (${at})`,
  aim: (p, score) => {
    const goal = nextGoal(p, score);
    const who = whoIs(p, FR.programNames[p.name] ?? p.name);
    if (score < reachOf(p)) {
      const gap = pointsTo(reachOf(p), score);
      return p.range
        ? `${who} : encore ${gap} points pour entrer dans sa fourchette.`
        : `${who} : encore ${gap} points.`;
    }
    if (goal)
      return `${who} : vous êtes dans la fourchette. Encore ${goal - score} points pour atteindre le haut.`;
    return p.range
      ? `${who} : vous êtes au-dessus de la fourchette.`
      : `${who} : votre total atteint ${reachOf(p)}.`;
  },
  reached: (n, all, gap) =>
    n
      ? `Votre score en atteint ${n} sur ${all}. ${gap ? `Le suivant est à ${gap} points. ` : ""}Touchez-en un pour en faire votre objectif.`
      : `Le plus proche est à ${gap} points. Touchez-en un pour en faire votre objectif.`,
  how: "Chaque barre montre la moitié centrale des étudiants admis : un quart a un score plus bas, un quart un score plus haut. Les universités ne comptent que ceux qui ont envoyé un score. Une barre sans fin part d'un minimum publié par l'université. Touchez-la pour voir à qui il s'applique.",
  howAid:
    "Ces universités disent couvrir entièrement les besoins financiers de chaque étudiant admis, quel que soit son pays. Chaque barre montre la moitié centrale des étudiants qui ont envoyé un score. Chaque université calcule elle-même vos besoins et a sa propre date limite. Brown n'aide que les étudiants qui demandent l'aide en même temps que l'admission.",

  worth: "Ce que vaut votre score",
  worthText:
    "Ces deux universités américaines publient ce qu'un score au SAT rapporte à un étudiant étranger. Votre demande d'admission suffit, sans dossier en plus.",
  year: (n) => (n ? `${dollars(n)} par an` : "Pas encore"),
  yearShort: dollars,
  step: (gap, n) => `Encore ${gap} points : ${dollars(n)} par an`,
  topped: "Le haut du tableau",
  base: "Notes seules",
  tier: (from) => `${from}+`,
  awardColumns: ["SAT", "Par an"],
  mississippi:
    "Pour des notes de 3,5 à 3,74 sur l'échelle américaine, en 2026-2027, pour quatre ans au plus. Ces notes donnent 9 500 $ sans score, et vous recevez le montant le plus élevé. À partir de 3,75, les notes seules donnent 12 000 $ ou plus.",
  alabama:
    "Pour des notes de 3,5 ou plus sur l'échelle américaine, avec un score obtenu à une seule date et envoyé par le College Board. Ce sont les montants de la rentrée 2027. La date limite prioritaire était le 4 décembre 2026 ; ensuite, tout dépend des fonds restants.",
  money: "D'autres aides à connaître",

  where: "Centres d'examen",
  cost: "Payer l'inscription",
  costText: `Le SAT coûte ${FEE_ABROAD} $ ici : ${FEES_ABROAD.register} $ d'inscription et ${FEES_ABROAD.abroad} $ pour passer le test hors des États-Unis. S'inscrire en retard ajoute ${FEES_ABROAD.late} $. Ces prix du College Board sont valables jusqu'en juin 2027.`,
  id: "À apporter",
  testDay: "SAT",
  registerBy: (city) => `S'inscrire avant le (heure ${city})`,
  clash: "Ce qui tombe en même temps",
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
};

const WRITTEN: Record<Lang, typeof EN> = {
  en: EN,
  fr: FR,
  bn: BN,
  ur: UR,
  hi: HI,
  ar: AR,
  it: IT,
  vi: VI,
  tr: TR,
  zh: ZH,
  ko: KO,
};
export const WORDS = Object.fromEntries(
  Object.entries(WRITTEN).map(([lang, words]) => [lang, finished(lang as Lang, words)])
) as typeof WRITTEN;
export type CountryWords = typeof EN;

/** The page that lists every country (/sat-prep). */
export const HUB = {
  title: "SAT prep outside the United States | Karman Prep",
  description:
    "SAT scores by program, scholarships that pay by score, and test dates set against your own national exams, for eight countries in Africa and South Asia.",
  headline: "SAT prep outside the United States",
  lede: "Pick your country to see real SAT scores by program, what a score is worth in scholarships, and which test date fits your exams.",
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
