// shared.ts in French, name for name: what is true for every country's students, for the guides that have a
// French version. Links and dates are the English ones; guides.test.ts fails when the two disagree.
import {
  COMMON_APP,
  CSS_PROFILE as CSS_PROFILE_EN,
  GRID,
  NEXT_TEST as NEXT_TEST_EN,
} from "./shared";
import type { Block } from "./types";

type Points = Extract<Block, { points: unknown }>["points"][number];
type List = Extract<Block, { list: unknown }>["list"][number];
type Calendar = Extract<Block, { calendar: unknown }>["calendar"][number];

const untilOf = (x: Block | List) => (typeof x === "object" && "until" in x ? x.until! : "");

/* ---------- les chances ---------- */

export const UC =
  "[université de Californie](https://www.universityofcalifornia.edu/about-uc/information-center/admissions-source-school)";
export const UC_COST =
  "Une année sur le campus de Davis coûte [environ 77 000 à 97 000 $](https://www.ucdavis.edu/admissions/cost), et il y a très peu d'aide pour les étudiants étrangers.";
export const UC_NO_SAT =
  "L'université de Californie ne regarde plus les scores au SAT, et elle [décidera d'ici à la mi-2027](https://www.universityofcalifornia.edu/academic-senate-review-admissions) si elle change cela.";

export const CHANCES_TABLE: readonly Block[] = [
  {
    p: "Pour les États-Unis, le meilleur repère est le nombre d'étudiants étrangers que chaque université admet. Ces chiffres viennent des rapports annuels des universités elles-mêmes.",
  },
  {
    chances:
      "Candidats en première année vivant hors des États-Unis, pour la rentrée 2025 (Harvard : rentrée 2024). La moitié de la promotion de première année a eu un score entre les deux nombres du SAT, en comptant tous les étudiants qui ont envoyé un score, pas seulement les étrangers. L'aide concerne tous les étudiants étrangers qui préparent un bachelor.",
  },
  {
    p: "Regardez l'écart entre le haut et le bas du tableau. Bowdoin a admis environ 1 candidat étranger sur 80. Michigan State en a admis presque 9 sur 10. Commencez par l'argent : calculez ce que votre famille peut payer chaque année, puis cherchez les universités qui pourraient couvrir le reste. Parmi celles-ci, choisissez-en quelques-unes difficiles d'accès, quelques-unes de niveau intermédiaire, et au moins deux qui vous admettraient probablement.",
  },
  {
    p: "Regardez aussi la dernière colonne. Les universités les plus sélectives donnent souvent le plus d'argent. Certaines grandes universités publiques vous admettent facilement, puis vous demandent de payer presque tout.",
  },
];

/* ---------- le SAT ---------- */

export const SAT_REQUIRED: Block = {
  p: "Certaines universités ne liront pas votre dossier sans score. [Harvard](https://college.harvard.edu/admissions/apply/application-requirements), [Yale](https://admissions.yale.edu/standardized-testing), Brown et Cornell exigent aujourd'hui un score au SAT ou à l'ACT. [Princeton](https://admission.princeton.edu/apply/standardized-testing) en exigera un aussi pour les étudiants qui commenceront à la rentrée 2028.",
};
export const WASHINGTON_AND_LEE =
  "[Washington and Lee](https://www.wlu.edu/admissions/apply/test-optional-policy) couvre entièrement les besoins financiers des étudiants étrangers qu'elle admet. Elle dit aux élèves des systèmes scolaires nationaux à l'étranger d'envisager sérieusement d'envoyer un score s'ils peuvent passer le test.";
export const HARVARD_GRADES =
  "[Harvard](https://college.harvard.edu/admissions/apply/application-requirements) explique que les écoles du monde entier notent si différemment que les notes seules sont difficiles à comparer.";
export const CORNELL_STUDY: Block = {
  p: "[Cornell](https://irp.dpb.cornell.edu/wp-content/uploads/2024/04/Test-Score-Task-Force-update-release.pdf) a étudié les années où chacun choisissait d'envoyer ou non un score. En ingénierie, 30 % des candidats en avaient envoyé un, mais 61 % des admis l'avaient fait. Ceux qui envoient un score sont souvent solides sur d'autres plans aussi. Même en tenant compte des notes et d'autres facteurs, Cornell a constaté qu'envoyer un score rendait l'admission plus probable. L'étude porte sur tous les candidats, pas seulement les étrangers.",
};
export const NEXT_TEST: Block = {
  p: "Si vous postulez en ce moment, le prochain test a lieu le 6 mars 2027, et il faut s'inscrire au plus tard le 19 février. C'est trop tard pour les dates limites de janvier et de février, mais le score peut servir dans une université qui décide plus tard. Demandez à chacune.",
  until: untilOf(NEXT_TEST_EN),
};
export const KARMAN_TEST =
  "Le test blanc gratuit de Karman, en anglais comme le SAT, vous donne un score sur 1600 et montre les compétences qui vous coûtent le plus de points. Vous savez donc par où commencer.";

/* ---------- l'argent ---------- */

export const NEED: Block = {
  p: "Le prix affiché sur le site d'une université est le prix avant l'aide. Deux expressions décident de ce que vous paierez peut-être. Dans une université « need-blind », demander de l'argent ne change rien à votre admission. Dans une université « need-aware », cela peut compter.",
};
export const NEED_LISTS: readonly Points[] = [
  [
    "Need-blind, et vos besoins sont entièrement couverts",
    "Il y a notamment Harvard, [Yale](https://admissions.yale.edu/international), [Princeton](https://admission.princeton.edu/apply/international-students), [Brown](https://finaid.brown.edu/apply/first-year-international), [Bowdoin](https://www.bowdoin.edu/admissions/apply/international-students/index.html) et [Washington and Lee](https://www.wlu.edu/admissions/financial-aid/types-of-aid/international-student-aid).",
  ],
  [
    "Need-aware, et vos besoins sont entièrement couverts si l'université vous admet",
    "Il y a notamment Cornell, [Northwestern](https://undergradaid.northwestern.edu/help-support/international-students/), [Lafayette](https://admissions.lafayette.edu/apply/international-students/), [Bates](https://www.bates.edu/admission/apply/international-students/), [Grinnell](https://www.grinnell.edu/admission/apply/international), [Vassar](https://www.vassar.edu/admission/apply/international) et [Oberlin](https://www.oberlin.edu/admissions-and-aid/financial-aid/applying-aid-international-students).",
  ],
];
export const scoreAwards = (slug: string): Points => [
  "Une bourse fixée par votre score",
  `L'université de l'Alabama et l'université du Mississippi publient un tableau de scores au SAT et de montants en dollars. [Voyez ce que vaut le vôtre](/sat-prep/${slug}/fr#spw-worth).`,
];
export const FULL_NEED: Block = {
  p: "« Vos besoins », c'est ce que votre famille ne peut pas payer selon le calcul de l'université. Ce n'est pas ce que votre famille dit ne pas pouvoir payer. Parlez donc tôt de vrais chiffres à la maison.",
};
export const ASK_FOR_AID =
  "**Demandez l'aide en même temps que l'admission.** À Cornell, Washington and Lee, Vassar, Bates, Grinnell, Northwestern et ailleurs, si vous ne la demandez pas à ce moment-là, vous ne pourrez plus la demander ensuite.";
export const FREE_TO_APPLY = `**Postuler peut être gratuit.** [Plus de 650 universités](${COMMON_APP}) de la Common App ne demandent aucuns frais de dossier aux étudiants étrangers. Bates, Grinnell, Macalester, Oberlin et Wooster en font partie.`;
export const FEE_WAIVER = `**S'il y a des frais de dossier, demandez une dispense,** le « fee waiver » : vous ne les payez pas. Chaque université décide si elle l'accorde aux étudiants étrangers, et [ce tableau](${GRID}) montre lesquelles le font. Harvard dit que la demande ne joue pas contre vous.`;
export const AID_PAPERS =
  "**Préparez les papiers.** On demande en général aux familles leurs déclarations d'impôts, ou une attestation de non-déclaration, une lettre de l'employeur et des relevés bancaires. Si vos parents sont agriculteurs ou ont un petit commerce, demandez ce que l'université accepte à la place.";
export const CSS_PROFILE: List = {
  text: "**Le CSS Profile est gratuit cette saison.** Beaucoup d'universités utilisent ce formulaire du College Board pour l'aide. Il est hors ligne et son [retour est prévu le 15 janvier](https://newsroom.collegeboard.org/securityupdate), sans frais pour les dossiers de cette année. Si vous en avez commencé un avant le 22 novembre sans l'envoyer, il faudra recommencer. Bates, Grinnell, Macalester et Wooster ont leurs propres formulaires gratuits.",
  until: untilOf(CSS_PROFILE_EN),
};

/* ---------- le dossier ---------- */

export const NO_GPA =
  "Le formulaire demandera votre GPA, une moyenne sur l'échelle américaine. Si votre école n'en donne pas, la Common App dit de laisser la case vide. Ne calculez pas cette moyenne vous-même.";
export const ANY_OFFICIAL = `[Selon la Common App](${COMMON_APP}), vous pouvez inviter tout responsable de l'école qui a accès à vos résultats scolaires.`;
export const TWO_TEACHERS =
  "Beaucoup d'universités demandent des lettres de deux professeurs de matières différentes. Choisissez les deux qui savent comment vous réfléchissez, pas les deux plus titrés. Laissez-leur un mois, et rappelez-leur un projet ou un moment en classe dont ils pourraient parler.";
export const ACTIVITIES =
  "Vous n'avez pas besoin d'une liste de clubs. [La Common App compte aussi](https://www.commonapp.org/apply/first-year-students) les petits emplois, les loisirs et les responsabilités familiales.";
export const ENGLISH_YEARS =
  "[Princeton](https://admission.princeton.edu/apply/international-students) ne demande pas de test après trois ans dans une école qui enseigne en anglais, et [Yale](https://admissions.yale.edu/standardized-testing) après deux ans.";
export const NOT_YOUR_WORK =
  "[La Common App traite](https://www.commonapp.org/fraud-policy) comme une fraude un essai copié, ou un texte écrit par une IA et présenté comme le vôtre.";

/* ---------- les dates : rentrée 2028 ---------- */

export const PATTERN =
  "Les dates suivent le modèle de cette année, parce que celles de l'an prochain ne sont pas encore publiées. Vérifiez chacune en août.";
export const APPLYING: readonly Calendar[] = [
  [
    "1er août 2027",
    "Ouverture de la Common App. C'est un seul formulaire, accepté par des centaines d'universités.",
  ],
  [
    "Août à octobre 2027",
    "Repassez le SAT si nécessaire. Le College Board prévoit des tests le 28 août, le 18 septembre et le 9 octobre.",
  ],
  [
    "1er au 15 novembre 2027",
    "Premières dates limites. L'« Early Decision » vous engage : si l'université vous admet, vous y allez. Ne la signez pas avant que votre famille sache ce qu'elle peut payer.",
  ],
  [
    "Novembre 2027 à février 2028",
    "Formulaires d'aide à rendre. Dans beaucoup d'universités, c'est le même jour que votre dossier : notez les deux dates.",
  ],
  ["1er au 15 janvier 2028", "La plupart des dates limites ordinaires."],
  ["Fin mars 2028", "La plupart des réponses arrivent."],
];
export const AFTER_YES: Calendar = [
  "Dès que vous acceptez",
  "Demandez votre I-20, le formulaire nécessaire pour le visa, et prenez rendez-vous pour l'entretien.",
];
export const YOUR_MIDNIGHT: Block = {
  p: "Sur la Common App, une date limite se termine à 23 h 59 chez vous, pas à l'heure de l'université. Les formulaires d'aide peuvent fonctionner autrement : vérifiez-les un par un.",
};

/* ---------- les dates : encore possibles pour la rentrée 2027 ---------- */

export const STILL_OPEN: Block = {
  p: "Il est encore temps pour la rentrée 2027, mais pas partout. Ces universités acceptent encore, après le Nouvel An, les candidatures d'étudiants étrangers en première année. Vérifiez la date sur la page de l'université avant de commencer : des listes comme celle de la Common App peuvent se tromper pour les étudiants étrangers.",
};
export const LATE: readonly List[] = [
  { text: "Bates : 10 janvier, et le dossier est gratuit.", until: "2027-01-10" },
  {
    text: "Grinnell, Macalester et Oberlin : 15 janvier, et le dossier est gratuit. Grinnell et Oberlin veulent aussi votre formulaire d'aide ce jour-là, et Macalester au plus tard le 22 janvier. Utilisez leurs propres formulaires gratuits, sans attendre le CSS Profile.",
    until: "2027-01-15",
  },
  {
    text: "[Wooster](https://wooster.edu/admissions/financial-aid/international-students) : 15 février, et le dossier est gratuit. Elle cherche des familles qui peuvent payer de 40 % à 50 % du coût.",
    until: "2027-02-15",
  },
  {
    text: "[Michigan State](https://admissions.msu.edu/apply/international) : 1er avril, ou 1er février pour une réponse plus rapide.",
    until: "2027-04-01",
  },
  {
    text: "[Roanoke College](https://www.roanoke.edu/admissions/international_student_admissions/international_dates_and_deadlines) : 15 avril, et le dossier est gratuit.",
    until: "2027-04-15",
  },
  {
    text: "[Université de Houston](https://www.uh.edu/undergraduate-admissions/apply/international/international-freshman/) : 3 mai, avec vos documents au plus tard le 10 mai. Les frais sont de 90 $.",
    until: "2027-05-03",
  },
  "[Iowa State](https://www.iastate.edu/admission-and-aid/admissions/international-students) : pas de date limite fixe, mais elle demande un relevé bancaire d'au moins 49 300 $.",
];

/* ---------- le visa ---------- */

export const NORTH_AFRICA_REFUSALS =
  "Un rapport donne une moyenne de [64 % de refus en 2025](https://shorelight.widen.net/s/gggtjq8lwp/sl_white-paper_beyond-the-interview_26_lr) pour les visas étudiants dans les pays d'Afrique du Nord. Le taux de votre pays peut être très différent.";
export const DEPOSIT =
  "Avant de payer un acompte pour garder votre place, demandez s'il est remboursé en cas de refus de visa.";
export const VISA_FEES: Block = {
  p: "Quand vous acceptez une offre, l'université vérifie que vous pouvez payer et vous envoie un formulaire appelé I-20. Vous payez ensuite deux frais au gouvernement américain : [350 $ pour SEVIS](https://www.ice.gov/sevis/i901), le fichier des étudiants, et [185 $ pour le visa](https://www.ecfr.gov/current/title-22/chapter-I/subchapter-C/part-22/section-22.1). Une loi de 2025 ajoute au moins 250 $ quand un visa est délivré. Certains consulats auraient [commencé à les demander](https://www.bu.edu/isso/2026/05/19/visa-integrity-fee/) : gardez cette somme prête.",
};
export const APPLY_SOON =
  "**Faites la demande dès que vous avez votre I-20.** Le Département d'État américain a [prévenu que l'attente serait plus longue](https://thepienews.com/us-state-department-warns-of-longer-visa-processing-times/) en raison d'un décret signé en décembre 2026.";
export const SAME_MONEY =
  "**Apportez les mêmes preuves de ressources** que celles montrées à l'université.";
export const SOCIAL_MEDIA =
  "**Vos réseaux sociaux sont examinés aussi.** On vous demande les comptes utilisés pendant les cinq dernières années, et on vous dit [de les rendre publics](https://iss.washington.edu/screening-and-vetting-for-visa-applicants/).";
export const FOUR_YEARS =
  "**Vous lirez peut-être que les étudiants ne peuvent rester que quatre ans.** Cette règle n'est jamais entrée en vigueur. Un tribunal [l'a annulée en novembre 2026](https://www.nafsa.org/legal-defense-DS), et le gouvernement pourrait encore faire appel. Posez la question à votre université avant de partir.";

/* ---------- l'aide ---------- */

export const AGENTS: readonly Block[] = [
  {
    p: "Attention aux agences. [Le gouvernement américain le dit](https://studyinthestates.dhs.gov/students/get-started/what-is-a-commission-based-recruiter) : vous n'avez pas besoin d'un agent pour obtenir un visa étudiant. Partez si quelqu'un :",
  },
  {
    list: [
      "dit pouvoir vous faire admettre. Aucun agent n'a d'influence là-dessus.",
      "propose d'écrire votre essai ou de fabriquer un document. Un faux papier peut vous coûter ce visa et les suivants.",
      "veut garder votre I-20, ou donne à l'université sa propre adresse e-mail à la place de la vôtre.",
    ],
  },
];
export const CHECK_THE_COLLEGE: Block = {
  p: "Avant d'envoyer de l'argent à une université, vérifiez deux choses : qu'elle est [accréditée](https://ope.ed.gov/dapip/), et qu'elle a [le droit d'inscrire des étudiants étrangers](https://studyinthestates.dhs.gov/school-search).",
};
export const CLOSING: readonly Block[] = [
  {
    p: "Vous n'avez pas à tout faire d'un coup, ni à le faire sans aide. Si quelque chose ici n'est pas clair ou n'est plus à jour, [dites-le-nous](/contact) pour que nous puissions le corriger.",
  },
  { test: "Passer le test blanc gratuit" },
];
export const FREE_TEST_BUTTON: Block = { test: "Passer le test blanc gratuit" };
