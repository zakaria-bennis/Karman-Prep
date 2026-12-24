// Egypt, Morocco, Algeria and Tunisia. Sources and confidence: docs/search/north-africa.md.
import type { Country } from "./types";

const CHECKED = "2026-12-24";
const KFUPM = {
  name: "King Fahd University of Petroleum and Minerals, Saudi Arabia",
  rule: "At least 1350, and you also have to pass its own math test. Reaching 1350 doesn't guarantee a place.",
  now: {
    text: "Registration runs February 1 to 11, 2027. That's before the March SAT, so you'd need a score by then.",
    until: "2027-02-11",
  },
  needs: 1350,
  more: true,
  url: "https://apply.kfupm.edu.sa/undergraduate-sat-admission/",
} as const;
const BOCCONI = {
  name: "Bocconi University, Italy",
  rule: "At least 1040, with 520 in each section. The math and AI degree asks for 600 in Math.",
  needs: 1040,
  more: true,
  url: "https://www.unibocconi.it/en/applying-bocconi/bachelor-and-law-programs/application-and-admissions/sat-and-act",
} as const;
const KFUPM_FR = {
  ...KFUPM,
  name: "Université du roi Fahd (KFUPM), Arabie saoudite",
  rule: "Au moins 1350, et il faut aussi réussir son test de mathématiques. Atteindre 1350 ne garantit pas une place.",
  now: {
    text: "Les inscriptions vont du 1er au 11 février 2027. C'est avant le SAT de mars : il vous faut donc déjà un score.",
    until: "2027-02-11",
  },
} as const;
const BOCCONI_FR = {
  ...BOCCONI,
  name: "Université Bocconi, Italie",
  rule: "Au moins 1040, dont 520 dans chaque section. La licence de mathématiques et d'IA demande 600 en maths.",
} as const;
/** College Board's rules for an ID outside the United States, the same in these four countries. */
const ID =
  "Bring an original, unexpired passport, national ID card or current school ID with your photo. The text must be in clear English, and your name must match your admission ticket. If your card has no English on it, bring your passport. From age 21, a school ID isn't accepted. If you travel to another country to test, you must bring your passport.";
const ID_FR =
  "Apportez l'original d'un passeport, d'une carte d'identité nationale ou d'une carte scolaire de l'année, en cours de validité et avec votre photo. Le texte doit être lisible en anglais et votre nom doit être le même que sur votre convocation. Si votre carte n'a pas de texte en anglais, apportez votre passeport. À partir de 21 ans, la carte scolaire n'est pas acceptée. Si vous passez le test dans un autre pays, le passeport est obligatoire.";

export const EGYPT: Country = {
  slug: "egypt",
  name: "Egypt",
  zone: "Africa/Cairo",
  city: "Cairo",
  checked: CHECKED,
  en: {
    title: "SAT prep in Egypt: check your score | Karman Prep",
    description:
      "See which universities in Egypt take your SAT score, what AUC asks for, where the test centers are, and take a free full-length practice test online.",
    headline: "SAT prep in Egypt",
    lede: "Put in your score to see which universities in Egypt and abroad will take it.",
    use: {
      text: "Students in the American Diploma use the SAT to apply to universities in Egypt. Any student can use it to apply abroad.",
      list: [
        {
          name: "The American University in Cairo",
          rule: "American Diploma applicants need at least 950 to be considered. Engineering and computer science ask for 560 in Math. For actuarial science and data science, AUC's pages give both 560 and 690, so ask.",
          needs: 950,
          more: true,
          url: "https://www.aucegypt.edu/admissions/undergraduate-requirements/secondary-school-certificates",
        },
        {
          name: "Badya University",
          rule: "Takes the SAT, the ACT or the EST from American Diploma students. A SAT taken in another country needs proof that you were a legal resident of that country.",
          url: "https://www.badyauni.edu.eg/wp-content/uploads/2026/07/American-Diploma-2026.pdf",
        },
        KFUPM,
        BOCCONI,
      ],
      ask: "Reports disagree about the lowest SAT score public universities accept from American Diploma students. Ask the admissions coordination office (Tansik) for this year's rule before you rely on a number.",
    },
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
      id: ID,
    },
    questions: [
      [
        "Is the SAT available in Egypt now?",
        "Yes. College Board stopped testing in Egypt in 2020 over test security and brought the SAT back in June 2025, at weekend test centers.",
      ],
      [
        "Is the EST the same as the SAT?",
        "No. They're different tests from different companies. Some universities in Egypt accept either one, but universities abroad may not know the EST. Check with each university.",
      ],
    ],
    help: {
      text: "AMIDEAST has offices in Cairo and Alexandria. Ask what help they give students applying to the United States.",
      link: ["AMIDEAST Egypt", "https://www.amideast.org/egypt"],
    },
  },
};

export const MOROCCO: Country = {
  slug: "morocco",
  name: "Morocco",
  // Morocco went back to GMT for good on September 20, 2026 (decree 2.26.530), and a server with an older
  // copy of the time zones still has it an hour ahead
  zone: "Etc/GMT",
  city: "Casablanca",
  cityFr: "de Casablanca",
  checked: CHECKED,
  en: {
    title: "SAT prep in Morocco: check your score | Karman Prep",
    description:
      "See which universities take your SAT score from Morocco, where the test centers are in Casablanca, Rabat, Tangier and Ifrane, and take a free practice test.",
    headline: "SAT prep in Morocco",
    lede: "Put in your score to see which universities will take it.",
    use: {
      text: "Most students in Morocco take the SAT to apply to universities abroad. At home, Al Akhawayn University accepts it too.",
      list: [
        {
          name: "Al Akhawayn University, Ifrane",
          rule: "Accepts a SAT score in place of its own entrance test, the GAT.",
          url: "https://aui.ma/admission-aid/undergraduates/freshmen",
        },
        BOCCONI,
        KFUPM,
      ],
      ask: "Al Akhawayn's own pages give two different minimum scores. Write to admissions@aui.ma and ask which one applies to you.",
    },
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
      centers:
        "College Board listed seven test centers in Morocco for each of the March, May and June 2027 dates. Marrakech had one for the May test only. With so few centers, register as soon as you've picked a date.",
      cities: ["Casablanca", "Rabat", "Tangier", "Ifrane", "Beni Mellal", "Marrakech (May)"],
      id: ID,
    },
    questions: [
      [
        "Is the SAT given in French or Arabic?",
        "No. The whole test is in English, including the math questions.",
      ],
      [
        "Did the time change in Morocco affect the test?",
        "The SAT starts by the local clock at your test center. Morocco went back to GMT in September 2026, so check any older time tables before you plan a call or a class with someone abroad.",
      ],
    ],
    help: {
      text: "AMIDEAST has offices in Casablanca and Rabat. Ask what help they give students applying to the United States.",
      link: ["AMIDEAST Morocco", "https://www.amideast.org/morocco"],
    },
  },
  fr: {
    title: "SAT au Maroc : score, prix et centres | Karman Prep",
    description:
      "Passer le SAT au Maroc : les universités qui prennent votre score, le prix, les centres à Casablanca, Rabat, Tanger et Ifrane, et un test blanc complet et gratuit.",
    headline: "Passer le SAT au Maroc",
    lede: "Entrez votre score pour voir quelles universités l'acceptent.",
    use: {
      text: "La plupart des élèves au Maroc passent le SAT pour étudier à l'étranger. Au Maroc, l'université Al Akhawayn l'accepte aussi.",
      list: [
        {
          name: "Université Al Akhawayn, Ifrane",
          rule: "Accepte un score au SAT à la place de son propre test d'entrée, le GAT.",
          url: "https://aui.ma/admission-aid/undergraduates/freshmen",
        },
        BOCCONI_FR,
        KFUPM_FR,
      ],
      ask: "Les pages d'Al Akhawayn donnent deux scores minimums différents. Écrivez à admissions@aui.ma pour savoir lequel s'applique à vous.",
    },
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
      centers:
        "Le College Board affichait sept centres au Maroc pour chacune des dates de mars, mai et juin 2027. Marrakech n'en a un que pour le test de mai. Les centres sont peu nombreux : inscrivez-vous dès que votre date est choisie.",
      cities: ["Casablanca", "Rabat", "Tanger", "Ifrane", "Béni Mellal", "Marrakech (mai)"],
      id: ID_FR,
    },
    questions: [
      [
        "Peut-on passer le SAT en français ou en arabe ?",
        "Non. Tout le test est en anglais, y compris les questions de maths.",
      ],
      [
        "Le changement d'heure au Maroc compte-t-il pour le test ?",
        "Le SAT commence à l'heure locale de votre centre. Le Maroc est revenu à l'heure GMT en septembre 2026 : vérifiez les anciens tableaux d'horaires avant de prévoir un appel ou un cours avec l'étranger.",
      ],
      [
        "Karman est-il en français ?",
        "Non. Les questions, les explications et le test blanc sont en anglais, comme le SAT.",
      ],
    ],
    help: {
      text: "AMIDEAST a des bureaux à Casablanca et à Rabat. Demandez-leur quelle aide ils proposent pour étudier aux États-Unis.",
      link: ["AMIDEAST Maroc", "https://www.amideast.org/morocco"],
    },
  },
};

export const ALGERIA: Country = {
  slug: "algeria",
  name: "Algeria",
  zone: "Africa/Algiers",
  city: "Algiers",
  cityFr: "d'Alger",
  checked: CHECKED,
  en: {
    title: "SAT prep in Algeria: check your score | Karman Prep",
    description:
      "See which universities take your SAT score from Algeria, where the country's one test center is, and take a free full-length practice test online.",
    headline: "SAT prep in Algeria",
    lede: "Put in your score to see which universities abroad will take it.",
    use: {
      text: "We didn't find a university in Algeria that uses the SAT. Students here take it to apply abroad.",
      list: [BOCCONI, KFUPM],
      ask: "Each university sets its own rule, and many in the United States let you choose whether to send a score. Check the admissions page of every university on your list.",
    },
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
      centers:
        "College Board listed one test center in Algeria for March, May and June 2027: the Higher Institute of Science Tech in Dely Brahim, Algiers. Everyone in the country shares it, so register as early as you can.",
      cities: ["Algiers (Dely Brahim)"],
      id: ID,
    },
    questions: [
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
    title: "SAT en Algérie : score, prix et centre | Karman Prep",
    description:
      "Passer le SAT en Algérie : les universités qui prennent votre score, le prix, le centre d'examen à Alger, et un test blanc complet et gratuit.",
    headline: "Passer le SAT en Algérie",
    lede: "Entrez votre score pour voir quelles universités à l'étranger l'acceptent.",
    use: {
      text: "Nous n'avons trouvé aucune université en Algérie qui utilise le SAT. Les élèves le passent pour étudier à l'étranger.",
      list: [BOCCONI_FR, KFUPM_FR],
      ask: "Chaque université a sa propre règle, et beaucoup d'universités américaines vous laissent choisir d'envoyer ou non un score. Vérifiez la page d'admission de chaque université de votre liste.",
    },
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
      centers:
        "Le College Board affichait un seul centre en Algérie pour mars, mai et juin 2027 : le Higher Institute of Science Tech à Dely Brahim, Alger. Tout le pays le partage, donc inscrivez-vous le plus tôt possible.",
      cities: ["Alger (Dely Brahim)"],
      id: ID_FR,
    },
    questions: [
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
  zone: "Africa/Tunis",
  city: "Tunis",
  cityFr: "de Tunis",
  checked: CHECKED,
  without: ["2027-05-01"],
  en: {
    title: "SAT prep in Tunisia: check your score | Karman Prep",
    description:
      "See which universities take your SAT score from Tunisia, which dates have a test center in Tunis or Sousse, and take a free full-length practice test.",
    headline: "SAT prep in Tunisia",
    lede: "Put in your score to see which universities abroad will take it.",
    use: {
      text: "We didn't find a university in Tunisia that uses the SAT. Students here take it to apply abroad.",
      list: [BOCCONI, KFUPM],
      ask: "Each university sets its own rule, and many in the United States let you choose whether to send a score. Check the admissions page of every university on your list.",
    },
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
      centers:
        "College Board listed AMIDEAST in Tunis and AMIDEAST in Sousse for March and June 2027. In June the American Cooperative School of Tunis is a center too.",
      cities: ["Tunis", "Sousse", "Laouina (June)"],
      id: ID,
      dates:
        "No center in Tunisia was listed for the May 1 test when we checked. A center can still be added, so look again before you plan around it.",
    },
    questions: [
      [
        "Should I register for March or June?",
        "Take a practice test first. If your score is close to what your universities ask for, March leaves June as a second chance. If it isn't, June gives you more weeks to prepare.",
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
    title: "SAT en Tunisie : score, prix et centres | Karman Prep",
    description:
      "Passer le SAT en Tunisie : les universités qui prennent votre score, le prix, les centres à Tunis et Sousse, et un test blanc complet et gratuit.",
    headline: "Passer le SAT en Tunisie",
    lede: "Entrez votre score pour voir quelles universités à l'étranger l'acceptent.",
    use: {
      text: "Nous n'avons trouvé aucune université en Tunisie qui utilise le SAT. Les élèves le passent pour étudier à l'étranger.",
      list: [BOCCONI_FR, KFUPM_FR],
      ask: "Chaque université a sa propre règle, et beaucoup d'universités américaines vous laissent choisir d'envoyer ou non un score. Vérifiez la page d'admission de chaque université de votre liste.",
    },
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
      centers:
        "Le College Board affichait AMIDEAST à Tunis et AMIDEAST à Sousse pour mars et juin 2027. En juin, l'American Cooperative School of Tunis est aussi un centre.",
      cities: ["Tunis", "Sousse", "L'Aouina (juin)"],
      id: ID_FR,
      dates:
        "Aucun centre en Tunisie n'était affiché pour le test du 1er mai quand nous avons vérifié. Un centre peut encore être ajouté : regardez de nouveau avant de choisir cette date.",
    },
    questions: [
      [
        "Faut-il choisir mars ou juin ?",
        "Passez d'abord un test blanc. Si votre score est proche de ce que demandent vos universités, mars vous laisse juin comme deuxième chance. Sinon, juin vous donne plus de semaines pour vous préparer.",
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
