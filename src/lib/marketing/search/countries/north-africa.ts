// Egypt, Morocco, Algeria and Tunisia. Sources and confidence: docs/search/north-africa.md.
import type { Program } from "../programs";
import { EGYPT_AR } from "./egypt.ar";
import type { Country, Rule } from "./types";

const CHECKED = "2026-12-24";
const AUB = "https://www.aub.edu.lb/Registrar/catalogue2026-27/ug/Pages/admissions.aspx";
const AUB_AWARD =
  "https://www.aub.edu.lb/admissions/Sophomore-freshmen/Documents/AUB%20Admissions%20Brochure.pdf";
/** Universities near the Mediterranean and the Gulf that name a total. */
const NEARBY: readonly Program[] = [
  {
    at: "King Fahd (KFUPM)",
    name: "SAT admission",
    land: "saudi",
    least: 1350,
    also: "kfupm",
    url: "https://apply.kfupm.edu.sa/undergraduate-sat-admission/",
  },
  {
    at: "American University of Beirut",
    name: "Engineering",
    land: "lebanon",
    least: 1350,
    also: "aub",
    url: AUB,
  },
  {
    at: "American University of Beirut",
    name: "Business",
    land: "lebanon",
    least: 1270,
    also: "aub",
    url: AUB,
  },
  {
    at: "American University of Beirut",
    name: "Nursing",
    land: "lebanon",
    least: 1170,
    also: "aub",
    url: AUB,
  },
  {
    at: "Bocconi",
    name: "Economics and business",
    land: "italy",
    least: 1040,
    also: "bocconi",
    url: "https://www.unibocconi.it/en/applying-bocconi/bachelor-and-law-programs/application-and-admissions/sat-and-act",
  },
];
const HOW =
  "These are minimum totals each university publishes. Tap one to see what it applies to, or pick a field to see the scores U.S. programs report.";
const HOW_FR =
  "Ce sont des totaux minimums publiés par chaque université. Touchez-en un pour voir à qui il s'applique, ou choisissez un domaine pour voir les scores des programmes américains.";

const SAWIRIS =
  "https://sawirisfoundation.org/scholarships/the-onsi-sawiris-scholarship-program-undergraduate/";

/** Scholarships open to all four countries. */
const BEIRUT: Rule = {
  name: "American University of Beirut",
  rule: "Takes 10% off tuition for an SAT score of 1500 or more. It counts your best section scores from different dates.",
  url: AUB_AWARD,
};
const MASTERCARD: Rule = {
  name: "Mastercard Foundation Scholars at AUC",
  rule: "Pays the full cost of the American University in Cairo, for citizens of African countries who live in Africa and have financial need.",
  url: "https://www.aucegypt.edu/admissions/scholarships/donor-funded/mastercard-foundation-scholars-program",
};
const LEADERS: Rule = {
  name: "Tomorrow's Leaders",
  rule: "Four years at the American University of Beirut or the Lebanese American University, paid by the U.S. State Department, for students in their final year. The last round was for students starting in August 2027, so plan for it a year before you finish school.",
  url: "https://www.aub.edu.lb/mepi/Pages/MEPI-TLU.aspx",
};
const BEIRUT_FR: Rule = {
  ...BEIRUT,
  name: "Université américaine de Beyrouth",
  rule: "Retire 10 % des frais de scolarité pour un score de 1500 ou plus au SAT. Elle retient votre meilleur score dans chaque section, même à des dates différentes.",
};
const MASTERCARD_FR: Rule = {
  ...MASTERCARD,
  name: "Bourse Mastercard Foundation à l'AUC",
  rule: "Paie tout le coût de l'Université américaine du Caire, pour des citoyens de pays africains qui vivent en Afrique et ont un besoin financier.",
};
const LEADERS_FR: Rule = {
  ...LEADERS,
  rule: "Quatre ans à l'Université américaine de Beyrouth ou à la Lebanese American University, payés par le Département d'État américain, pour les élèves de terminale. La dernière session concernait la rentrée d'août 2027 : préparez-la un an avant la fin du lycée.",
};
/** How a bac average out of 20 is read, from the one U.S. body that prints a table. */
const BAC =
  "Each university has its own way. One published table is the NCAA's, which runs U.S. college sports: 14 out of 20 or more counts as an A, and 12 to 13.99 as a B.";
const BAC_FR =
  "Chaque université a sa méthode. Un tableau est public, celui de la NCAA, qui organise le sport universitaire américain : 14 sur 20 ou plus compte comme un A, et de 12 à 13,99 comme un B.";
/** College Board's rules for an ID outside the United States, the same in these four countries. */
const ID =
  "Bring an original, unexpired passport, national ID card or current school ID with your photo. The text must be in clear English, and your name must match your admission ticket. If your card has no English on it, bring your passport. From age 21, a school ID isn't accepted. If you travel to another country to test, you must bring your passport.";
const ID_FR =
  "Apportez l'original d'un passeport, d'une carte d'identité nationale ou d'une carte scolaire de l'année, en cours de validité et avec votre photo. Le texte doit être lisible en anglais et votre nom doit être le même que sur votre convocation. Si votre carte n'a pas de texte en anglais, apportez votre passeport. À partir de 21 ans, la carte scolaire n'est pas acceptée. Si vous passez le test dans un autre pays, le passeport est obligatoire.";

export const EGYPT: Country = {
  slug: "egypt",
  name: "Egypt",
  door: "The scholarship 1450 opens, and AUC's scores",
  zone: "Africa/Cairo",
  city: "Cairo",
  cityIn: "القاهرة",
  checked: CHECKED,
  en: {
    title: "SAT scores by program, for Egypt | Karman Prep",
    description:
      "For students in Egypt: SAT scores by program, the scholarship that asks for 1450, what AUC looks for, and which SAT date fits Thanaweya Amma and IGCSE.",
    headline: "SAT prep in Egypt",
    lede: "See the SAT scores real programs report, the scholarship 1450 opens, and which test date fits around your exams.",
    home: {
      label: "Egypt and nearby",
      how: HOW,
      programs: [
        {
          at: "Onsi Sawiris Scholarship",
          name: "Full cost at Harvard, Stanford, Chicago, Penn or MIT",
          least: 1450,
          note: "You also need a 3.5 GPA or 90%, activities outside class, and 5.5 in TOEFL (100 on the old scale) or 7.5 in IELTS. Your SAT has to be less than two years old. The university has to admit you too.",
          url: SAWIRIS,
        },
        ...NEARBY.filter((p) => p.name !== "Nursing"),
        {
          at: "American University in Cairo",
          name: "With the American Diploma",
          least: 950,
          note: "Engineering and computer science also ask for 560 in Math.",
          url: "https://www.aucegypt.edu/admissions/undergraduate-requirements/secondary-school-certificates",
        },
      ],
    },
    use: {
      headline: "What universities in Egypt do with it",
      list: [
        {
          name: "The American University in Cairo",
          rule: "With the American Diploma, you need at least 950 to be considered. A strong English score on the SAT doesn't replace TOEFL, IELTS or Duolingo there, so plan for both.",
          url: "https://www.aucegypt.edu/admissions/undergraduate-requirements/secondary-school-certificates",
        },
        {
          name: "Badya University",
          rule: "Takes the SAT, the ACT or the EST from American Diploma students. An SAT taken in another country needs proof that you were a legal resident of that country.",
          url: "https://www.badyauni.edu.eg/wp-content/uploads/2026/07/American-Diploma-2026.pdf",
        },
      ],
      ask: "Aiming for a public university with the American Diploma? Get this year's cutoffs from the admissions coordination office (Tansik) before you rely on a number.",
    },
    money: [
      {
        name: "Onsi Sawiris Scholarship",
        rule: "Pays the full cost of Harvard, Stanford, Chicago, Penn or MIT for Egyptians who live in Egypt. It asks for 1450 on the SAT and covers engineering, economics, finance and management, but not computer science or computer engineering. You come back to Egypt for two years after.",
        now: {
          text: "To start in August 2028, apply by July 31, 2027. June 5 is the last SAT before that.",
          until: "2027-07-31",
        },
        url: SAWIRIS,
      },
      {
        name: "AUC Excellence scholarships",
        rule: "Take 20% to 100% off tuition. With the American Diploma, your SAT or ACT score decides the award. AUC says it takes a much higher score than admission does, and doesn't print the cutoffs.",
        now: { text: "The priority deadline is February 1, 2027.", until: "2027-02-01" },
        url: "https://www.aucegypt.edu/admissions/scholarships/excellence-program",
      },
      MASTERCARD,
      LEADERS,
    ],
    school: {
      headline: "From your school to the SAT",
      items: [
        [
          "If you're in the American Diploma",
          "You already study in English and know the topics. The SAT is a timed test, so what you need most is practice with its question types and its clock.",
        ],
        [
          "If you're in Thanaweya Amma",
          "You've done harder math than the SAT asks for: it has no calculus. What's new is reading every math question in English and working fast with a calculator on screen.",
        ],
        [
          "If you're doing IGCSE",
          "Most of the algebra and geometry will be familiar. Give your time to the grammar and punctuation questions, which follow fixed rules you can learn.",
        ],
      ],
    },
    taking: {
      headline: "Taking the SAT in Egypt",
      clash: {
        "2027-03-06":
          "In Ramadan, about three days before Eid. It comes before every Cambridge paper.",
        "2027-05-01":
          "Clear for Thanaweya Amma. For Cambridge IGCSE and A Levels, it's the end of the first week of exams.",
        "2027-06-05":
          "A few weeks before Thanaweya Amma, which is expected in late June, and a week before the second-year exams of the new Egyptian Baccalaureate, expected from June 12. Cambridge exams run until June 11.",
      },
      best: {
        text: "In Thanaweya Amma, May 1 comes after Ramadan and still about eight weeks before your exams. For IGCSE or A Levels, March 6 is the only date outside the exam season.",
        until: "2027-03-06",
      },
      centers:
        "College Board listed 68 test centers in Egypt for the March 2027 SAT, and 13 of them were already full. Register early if you want a center near you.",
      cities: [
        "Cairo",
        "Giza",
        "6th of October",
        "Alexandria",
        "Mansoura",
        "Port Said",
        "Ismailia",
        "New Damietta",
        "Benha",
        "Shebin El-Kom",
        "Assiut",
        "Luxor",
        "Hurghada",
      ],
      pay: "Banks limit what a card can spend on foreign websites, so check yours first. Banque Misr's sheet from August 2025 sets a separate monthly limit for it, 10,000 pounds on a Classic card, and says a new credit card works abroad only two months after it's issued.",
      id: ID,
    },
    questions: [
      [
        "How do U.S. universities read my grades?",
        "Each university has its own way. One published table is the NCAA's, which runs U.S. college sports: 80% or more counts as an A, and 65% to 79% as a B.",
      ],
      [
        "How many students from Egypt go to the United States?",
        "4,371 in 2025-26, and 1,391 of them were undergraduates, according to the Open Doors report. Texas had the most.",
      ],
      [
        "Is the SAT available in Egypt now?",
        "Yes. College Board stopped testing in Egypt in 2020 over test security and brought the SAT back in June 2025, at weekend test centers.",
      ],
      [
        "Is the EST the same as the SAT?",
        "No. They're different tests from different organizations. Some universities in Egypt accept either one. If you're applying abroad too, check that each university takes the EST.",
      ],
    ],
    help: {
      text: "EducationUSA is the U.S. government's free advising service. Its center for Egypt is at the U.S. Embassy in Cairo. Write to cairo@educationusa.org first and ask where to go.",
      link: [
        "EducationUSA's list of centers",
        "https://sites.google.com/educationusa.org/educationusamiddleeast/home",
      ],
    },
  },
  ar: EGYPT_AR,
};

export const MOROCCO: Country = {
  slug: "morocco",
  name: "Morocco",
  door: "Dates that miss the regional and the bac, and paying in dirhams",
  // Morocco went back to GMT for good on September 20, 2026 (decree 2.26.530), and a server with an older
  // copy of the time zones still has it an hour ahead
  zone: "Etc/GMT",
  city: "Casablanca",
  cityIn: "de Casablanca",
  checked: CHECKED,
  en: {
    title: "SAT scores by program, for Morocco | Karman Prep",
    description:
      "For students in Morocco: SAT scores by program, scholarships that pay by score, which SAT date fits around the bac, and how to pay for it in dirhams.",
    headline: "SAT prep in Morocco",
    lede: "See the SAT scores real programs report, what a score can win you, and which test date fits around the bac.",
    home: { label: "Closer to home", how: HOW, programs: NEARBY },
    money: [MASTERCARD, BEIRUT, LEADERS],
    school: {
      headline: "From your school to the SAT",
      items: [
        [
          "If you're in the Moroccan baccalaureate",
          "You've done harder math than the SAT asks for: it has no calculus. What's new is the English, in the math questions as well as the reading ones.",
        ],
        [
          "If you're in the French baccalaureate",
          "You're used to long written answers. Every SAT question is short: most have four choices, and some math questions ask you to type a number.",
        ],
        [
          "If you're at an American school",
          "You know the topics and the language. What you need most is practice with the question types and the clock.",
        ],
      ],
    },
    taking: {
      headline: "Taking the SAT in Morocco",
      clash: {
        "2027-03-06": "In Ramadan, about three days before Eid.",
        "2027-05-01":
          "Four weeks before the regional exam, expected on May 28 and 29. That exam is 25% of your bac.",
        "2027-06-05":
          "Two days after the national bac, expected from June 1 to 3. In a French lycée, it's the day after the Première maths paper and three days before philosophy.",
      },
      best: {
        text: "May 1 comes after Ramadan and still a month before the bac. If you take it in March, you'll have May or June as a second chance.",
        until: "2027-03-06",
      },
      centers:
        "College Board listed seven test centers in Morocco for each of the March, May and June 2027 dates. Marrakech had one for the May test only. With so few centers, register as soon as you've picked a date.",
      cities: ["Casablanca", "Rabat", "Tangier", "Ifrane", "Beni Mellal", "Marrakech (May)"],
      pay: "That's about 1,150 dirhams. The Office des Changes lets each person spend 20,000 dirhams a year on foreign websites with an international card, so the fee fits well inside it.",
      id: ID,
    },
    questions: [
      [
        "Can I use my score at Al Akhawayn University?",
        "Yes, in place of its own entrance test, the GAT. Its pages give two different minimum scores, so write to admissions@aui.ma and ask which one applies to you.",
      ],
      ["How is my bac average read in the United States?", BAC],
      [
        "How do I pay tuition abroad from Morocco?",
        "Your bank can transfer tuition up to the amount on the university's invoice, and 15,000 dirhams a month to live on, plus rent. The Office des Changes accepts a conditional admission letter for tuition.",
      ],
      [
        "Where do students from Morocco go in the United States?",
        "1,940 were there in 2025-26, according to the Open Doors report. After New York, Massachusetts and Florida, the state with the most was Mississippi, where Mississippi State University has a long partnership with the Université Internationale de Rabat, mostly for graduate engineering.",
      ],
    ],
    help: {
      text: "EducationUSA is the U.S. government's free advising service. Its center for Morocco is in Casablanca. It has moved, so write to casablanca@educationusa.org first and ask where to go.",
      link: [
        "EducationUSA's list of centers",
        "https://sites.google.com/educationusa.org/educationusamiddleeast/home",
      ],
    },
  },
  fr: {
    title: "SAT au Maroc : scores par filière et dates | Karman Prep",
    description:
      "Le SAT au Maroc : les scores par filière, les bourses fixées par le score, la date qui évite le bac et le régional, et comment payer en dirhams.",
    headline: "Passer le SAT au Maroc",
    lede: "Voyez les scores au SAT de vrais programmes, ce que votre score peut vous rapporter et la date qui évite le bac.",
    home: { label: "Plus près de chez vous", how: HOW_FR, programs: NEARBY },
    money: [MASTERCARD_FR, BEIRUT_FR, LEADERS_FR],
    school: {
      headline: "De votre lycée au SAT",
      items: [
        [
          "Vous préparez le baccalauréat marocain",
          "Vous avez déjà vu des mathématiques plus difficiles : le SAT ne contient ni dérivées ni intégrales. Ce qui change, c'est l'anglais, y compris dans les questions de maths.",
        ],
        [
          "Vous préparez le bac français",
          "Vous avez l'habitude de rédiger de longues réponses. Au SAT, chaque question est courte : la plupart ont quatre choix, et certaines questions de maths demandent de taper un nombre.",
        ],
        [
          "Vous êtes dans une école américaine",
          "Vous connaissez les sujets et la langue. Il vous faut surtout de la pratique avec les types de questions et le chronomètre.",
        ],
      ],
    },
    taking: {
      headline: "Passer le test au Maroc",
      clash: {
        "2027-03-06": "Pendant le ramadan, environ trois jours avant l'Aïd.",
        "2027-05-01":
          "Quatre semaines avant l'examen régional, prévu les 28 et 29 mai. Il compte pour 25 % de votre bac.",
        "2027-06-05":
          "Deux jours après l'examen national, prévu du 1er au 3 juin. Au lycée français, c'est le lendemain de l'épreuve de maths de première et trois jours avant la philosophie.",
      },
      best: {
        text: "Le 1er mai tombe après le ramadan et encore un mois avant le bac. Si vous le passez en mars, il vous reste mai ou juin comme deuxième chance.",
        until: "2027-03-06",
      },
      centers:
        "Le College Board affichait sept centres au Maroc pour chacune des dates de mars, mai et juin 2027. Marrakech n'en a un que pour le test de mai. Les centres sont peu nombreux : inscrivez-vous dès que votre date est choisie.",
      cities: ["Casablanca", "Rabat", "Tanger", "Ifrane", "Béni Mellal", "Marrakech (mai)"],
      pay: "Cela fait environ 1 150 dirhams. L'Office des Changes permet à chaque personne de dépenser 20 000 dirhams par an sur des sites étrangers avec une carte internationale : l'inscription y tient largement.",
      id: ID_FR,
    },
    questions: [
      [
        "Puis-je utiliser mon score à l'université Al Akhawayn ?",
        "Oui, à la place de son propre test d'entrée, le GAT. Ses pages donnent deux scores minimums différents : écrivez à admissions@aui.ma pour savoir lequel s'applique à vous.",
      ],
      ["Comment ma moyenne au bac est-elle lue aux États-Unis ?", BAC_FR],
      [
        "Comment payer des études à l'étranger depuis le Maroc ?",
        "Votre banque peut transférer les frais de scolarité jusqu'au montant de la facture, et 15 000 dirhams par mois pour vivre, en plus du loyer. Pour les frais de scolarité, l'Office des Changes accepte une admission conditionnelle.",
      ],
      [
        "Karman est-il en français ?",
        "Non. Les questions, les explications et le test blanc sont en anglais, comme le SAT.",
      ],
    ],
    help: {
      text: "EducationUSA est le service d'orientation gratuit du gouvernement américain. Son centre pour le Maroc est à Casablanca. Il a déménagé : écrivez d'abord à casablanca@educationusa.org et demandez où aller.",
      link: [
        "Les centres EducationUSA",
        "https://sites.google.com/educationusa.org/educationusamiddleeast/home",
      ],
    },
  },
};

export const ALGERIA: Country = {
  slug: "algeria",
  name: "Algeria",
  door: "The one center in Algiers, and how to pay the fee",
  zone: "Africa/Algiers",
  city: "Algiers",
  cityIn: "d'Alger",
  checked: CHECKED,
  en: {
    title: "SAT scores by program, for Algeria | Karman Prep",
    description:
      "For students in Algeria: SAT scores by program, scholarships that pay by score, the one test center in Algiers, and how the fee can be paid from there.",
    headline: "SAT prep in Algeria",
    lede: "See the SAT scores real programs report, what a score can win you, and how to take the test in Algiers.",
    home: { label: "Closer to home", how: HOW, programs: NEARBY },
    money: [MASTERCARD, BEIRUT, LEADERS],
    school: {
      headline: "From your school to the SAT",
      items: [
        [
          "If you're in a science or math stream",
          "You've done harder math than the SAT asks for: it has no calculus. What's new is reading every question in English and working fast with a calculator on screen.",
        ],
        [
          "If you're in another stream",
          "Start with algebra. It's a large part of SAT Math, and linear equations come back in many different forms.",
        ],
        [
          "If English is your third language",
          "Reading and Writing uses short texts, one question each. Read something in English every day, and learn the punctuation rules early, because they never change.",
        ],
      ],
    },
    taking: {
      headline: "Taking the SAT in Algeria",
      clash: {
        "2027-03-06": "In Ramadan, about three days before Eid.",
        "2027-05-01": "Clear, about a month before the bac.",
        "2027-06-05":
          "Probably days before the bac. The 2027 dates aren't official yet, and in 2026 it began on June 7. In a French lycée, it's the day after the Première maths paper and three days before philosophy.",
      },
      best: {
        text: "In your bac year, May 1 comes after Ramadan and before the last weeks of revision. Everyone in Algeria shares one test center, so register as soon as you've picked a date.",
        until: "2027-05-01",
      },
      centers:
        "College Board listed one test center in Algeria for March, May and June 2027: the Higher Institute of Science Tech in Dely Brahim, Algiers. The address it gives is a land plot (lot 04, no. 22), not a street, so find the way there before test day.",
      cities: ["Algiers (Dely Brahim)"],
      pay: "The travel allowance can't pay for a test you take in Algiers: the Bank of Algeria limits it to spending abroad on a trip. Its list of approved bank products does include international Visa, Mastercard and Amex cards for paying foreign websites, so ask your bank for one early.",
      id: ID,
    },
    questions: [
      ["How is my bac average read in the United States?", BAC],
      [
        "How many students from Algeria go to the United States?",
        "470 in 2025-26, more than double the 219 of five years earlier, according to the Open Doors report. Of those, 247 were undergraduates.",
      ],
      [
        "What if the center in Algiers is full?",
        "Look for a center in another country on College Board's search page, and bring your passport on test day. Check the visa rules for that country before you register.",
      ],
      [
        "Is the SAT given in French or Arabic?",
        "No. The whole test is in English, including the math questions.",
      ],
    ],
    help: {
      text: "EducationUSA is the U.S. government's network of advising centers for students who want to study in the United States.",
      link: ["Find an EducationUSA center", "https://educationusa.state.gov/find-advising-center"],
    },
  },
  fr: {
    title: "SAT en Algérie : scores par filière | Karman Prep",
    description:
      "Le SAT en Algérie : les scores par filière, les bourses fixées par le score, le centre d'examen à Alger, la date qui évite le bac et comment payer.",
    headline: "Passer le SAT en Algérie",
    lede: "Voyez les scores au SAT de vrais programmes, ce que votre score peut vous rapporter et comment passer le test à Alger.",
    home: { label: "Plus près de chez vous", how: HOW_FR, programs: NEARBY },
    money: [MASTERCARD_FR, BEIRUT_FR, LEADERS_FR],
    school: {
      headline: "De votre lycée au SAT",
      items: [
        [
          "Vous êtes en filière scientifique ou mathématique",
          "Vous avez déjà vu des mathématiques plus difficiles : le SAT ne contient ni dérivées ni intégrales. Ce qui change, c'est de lire chaque question en anglais et de travailler vite avec une calculatrice à l'écran.",
        ],
        [
          "Vous êtes dans une autre filière",
          "Commencez par l'algèbre. Elle occupe une grande partie des maths du SAT, et les équations du premier degré reviennent sous beaucoup de formes.",
        ],
        [
          "L'anglais est votre troisième langue",
          "La section Reading and Writing utilise des textes courts, avec une question chacun. Lisez en anglais chaque jour et apprenez tôt les règles de ponctuation : elles ne changent jamais.",
        ],
      ],
    },
    taking: {
      headline: "Passer le test en Algérie",
      clash: {
        "2027-03-06": "Pendant le ramadan, environ trois jours avant l'Aïd.",
        "2027-05-01": "Date libre, environ un mois avant le bac.",
        "2027-06-05":
          "Sans doute quelques jours avant le bac. Les dates de 2027 ne sont pas encore officielles ; en 2026, il a commencé le 7 juin. Au lycée français, c'est le lendemain de l'épreuve de maths de première et trois jours avant la philosophie.",
      },
      best: {
        text: "L'année du bac, le 1er mai tombe après le ramadan et avant les dernières semaines de révision. Toute l'Algérie partage un seul centre : inscrivez-vous dès que votre date est choisie.",
        until: "2027-05-01",
      },
      centers:
        "Le College Board affichait un seul centre en Algérie pour mars, mai et juin 2027 : le Higher Institute of Science Tech à Dely Brahim, Alger. L'adresse donnée est un lot de terrain (lot 04, n° 22), pas une rue : repérez le trajet avant le jour du test.",
      cities: ["Alger (Dely Brahim)"],
      pay: "Le droit de change ne peut pas payer un test passé à Alger : la Banque d'Algérie le réserve aux dépenses faites à l'étranger pendant un voyage. Sa liste de produits autorisés comprend des cartes internationales Visa, Mastercard et Amex pour payer sur des sites étrangers : demandez-en une à votre banque assez tôt.",
      id: ID_FR,
    },
    questions: [
      ["Comment ma moyenne au bac est-elle lue aux États-Unis ?", BAC_FR],
      [
        "Combien d'Algériens étudient aux États-Unis ?",
        "470 en 2025-2026, plus du double des 219 de cinq ans plus tôt, selon le rapport Open Doors. Parmi eux, 247 étaient en licence.",
      ],
      [
        "Et si le centre d'Alger est complet ?",
        "Cherchez un centre dans un autre pays sur la page de recherche du College Board, et apportez votre passeport le jour du test. Vérifiez les règles de visa de ce pays avant de vous inscrire.",
      ],
      [
        "Karman est-il en français ?",
        "Non. Les questions, les explications et le test blanc sont en anglais, comme le SAT.",
      ],
    ],
    help: {
      text: "EducationUSA est le réseau du gouvernement américain qui conseille les élèves qui veulent étudier aux États-Unis.",
      link: [
        "Trouver un centre EducationUSA",
        "https://educationusa.state.gov/find-advising-center",
      ],
    },
  },
};

export const TUNISIA: Country = {
  slug: "tunisia",
  name: "Tunisia",
  door: "The one spring date that misses the bac, and its two cities",
  zone: "Africa/Tunis",
  city: "Tunis",
  cityIn: "de Tunis",
  checked: CHECKED,
  without: ["2027-05-01"],
  en: {
    title: "SAT scores by program, for Tunisia | Karman Prep",
    description:
      "For students in Tunisia: SAT scores by program, scholarships that pay by score, and why March 6 is the SAT date to plan around in your bac year.",
    headline: "SAT prep in Tunisia",
    lede: "See the SAT scores real programs report, what a score can win you, and which test date misses the bac.",
    home: { label: "Closer to home", how: HOW, programs: NEARBY },
    money: [MASTERCARD, BEIRUT, LEADERS],
    school: {
      headline: "From your school to the SAT",
      items: [
        [
          "If you're in a math or science section",
          "You've done harder math than the SAT asks for: it has no calculus. What's new is reading every question in English and working fast with a calculator on screen.",
        ],
        [
          "If you're in the French baccalaureate",
          "You're used to long written answers. Every SAT question is short: most have four choices, and some math questions ask you to type a number.",
        ],
        [
          "If English is your third language",
          "Reading and Writing uses short texts, one question each. Read something in English every day, and learn the punctuation rules early, because they never change.",
        ],
      ],
    },
    taking: {
      headline: "Taking the SAT in Tunisia",
      clash: {
        "2027-03-06": "In Ramadan, about three days before Eid.",
        "2027-05-01":
          "No center in Tunisia was listed when we checked. One can still be added, so look again before you plan around it.",
        "2027-06-05":
          "The Saturday in the middle of the bac, which is announced for June 2, 3, 4, 7, 8 and 9. In a French lycée, it's three days before philosophy.",
      },
      best: {
        text: "In your bac year, March 6 is the date to plan around. It's the only one this spring with a center in Tunisia that doesn't fall during the bac.",
        until: "2027-03-06",
      },
      centers:
        "College Board listed AMIDEAST in Tunis and AMIDEAST in Sousse for March and June 2027. In June the American Cooperative School of Tunis is a center too.",
      cities: ["Tunis", "Sousse", "Laouina (June)"],
      pay: "That's about 350 dinars at December's rate. It counts against the yearly limit on your bank's card for foreign websites, and a parent may have to pay if you're still in school, so ask your bank early.",
      id: ID,
    },
    questions: [
      ["How is my bac average read in the United States?", BAC],
      [
        "How do I pay for studies abroad from Tunisia?",
        "Once you're admitted, the central bank lets your bank transfer tuition up to the invoice, 6,000 dinars a year to settle in and 4,000 dinars a month to live on.",
      ],
      [
        "How many students from Tunisia go to the United States?",
        "713 in 2025-26, and 335 of them were undergraduates, according to the Open Doors report. California had the most.",
      ],
      [
        "Is the SAT given in French or Arabic?",
        "No. The whole test is in English, including the math questions.",
      ],
    ],
    help: {
      text: "AMIDEAST has offices in Tunis and Sousse. Ask what help they give students applying to the United States.",
      link: ["AMIDEAST Tunisia", "https://www.amideast.org/tunisia"],
    },
  },
  fr: {
    title: "SAT en Tunisie : scores par filière | Karman Prep",
    description:
      "Le SAT en Tunisie : les scores par filière, les bourses fixées par le score, et pourquoi viser le 6 mars l'année du bac.",
    headline: "Passer le SAT en Tunisie",
    lede: "Voyez les scores au SAT de vrais programmes, ce que votre score peut vous rapporter et la date qui évite le bac.",
    home: { label: "Plus près de chez vous", how: HOW_FR, programs: NEARBY },
    money: [MASTERCARD_FR, BEIRUT_FR, LEADERS_FR],
    school: {
      headline: "De votre lycée au SAT",
      items: [
        [
          "Vous êtes en section mathématiques ou sciences",
          "Vous avez déjà vu des mathématiques plus difficiles : le SAT ne contient ni dérivées ni intégrales. Ce qui change, c'est de lire chaque question en anglais et de travailler vite avec une calculatrice à l'écran.",
        ],
        [
          "Vous préparez le bac français",
          "Vous avez l'habitude de rédiger de longues réponses. Au SAT, chaque question est courte : la plupart ont quatre choix, et certaines questions de maths demandent de taper un nombre.",
        ],
        [
          "L'anglais est votre troisième langue",
          "La section Reading and Writing utilise des textes courts, avec une question chacun. Lisez en anglais chaque jour et apprenez tôt les règles de ponctuation : elles ne changent jamais.",
        ],
      ],
    },
    taking: {
      headline: "Passer le test en Tunisie",
      clash: {
        "2027-03-06": "Pendant le ramadan, environ trois jours avant l'Aïd.",
        "2027-05-01":
          "Aucun centre en Tunisie n'était affiché quand nous avons vérifié. Un centre peut encore être ajouté : regardez de nouveau avant de choisir cette date.",
        "2027-06-05":
          "Le samedi au milieu du bac, dont les épreuves sont annoncées pour les 2, 3, 4, 7, 8 et 9 juin. Au lycée français, c'est trois jours avant la philosophie.",
      },
      best: {
        text: "L'année du bac, visez le 6 mars. C'est la seule date du printemps avec un centre en Tunisie qui ne tombe pas pendant le bac.",
        until: "2027-03-06",
      },
      centers:
        "Le College Board affichait AMIDEAST à Tunis et AMIDEAST à Sousse pour mars et juin 2027. En juin, l'American Cooperative School of Tunis est aussi un centre.",
      cities: ["Tunis", "Sousse", "L'Aouina (juin)"],
      pay: "Cela fait environ 350 dinars au taux de décembre. La somme compte dans le plafond annuel de la carte de votre banque pour les sites étrangers, et un parent devra peut-être payer si vous êtes encore au lycée : demandez tôt à votre banque.",
      id: ID_FR,
    },
    questions: [
      ["Comment ma moyenne au bac est-elle lue aux États-Unis ?", BAC_FR],
      [
        "Comment payer des études à l'étranger depuis la Tunisie ?",
        "Une fois admis, la Banque centrale permet à votre banque de transférer les frais de scolarité jusqu'au montant de la facture, 6 000 dinars par an pour l'installation et 4 000 dinars par mois pour vivre.",
      ],
      [
        "Combien de Tunisiens étudient aux États-Unis ?",
        "713 en 2025-2026, dont 335 en licence, selon le rapport Open Doors. La Californie en accueillait le plus.",
      ],
      [
        "Karman est-il en français ?",
        "Non. Les questions, les explications et le test blanc sont en anglais, comme le SAT.",
      ],
    ],
    help: {
      text: "AMIDEAST a des bureaux à Tunis et à Sousse. Demandez-leur quelle aide ils proposent pour étudier aux États-Unis.",
      link: ["AMIDEAST Tunisie", "https://www.amideast.org/tunisia"],
    },
  },
};
