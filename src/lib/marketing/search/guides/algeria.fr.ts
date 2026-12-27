// Algeria's guide in French. Sources: the English one's (algeria.ts), whose links it shares.
import { BOSTON, TEXAS_STATE } from "./algeria";
import { LATE_UNTIL, TRAVEL_BAN, UCAS } from "./shared";
import {
  ACTIVITIES,
  AGENTS,
  AID_PAPERS,
  ANY_OFFICIAL,
  APPLYING,
  APPLY_SOON,
  ASK_FOR_AID,
  CHANCES_TABLE,
  CHECK_THE_COLLEGE,
  CLOSING,
  CORNELL_STUDY,
  CSS_PROFILE,
  DEPOSIT,
  FEE_WAIVER,
  FOUR_YEARS,
  FREE_TEST_BUTTON,
  FREE_TO_APPLY,
  FULL_NEED,
  HARVARD_GRADES,
  KARMAN_TEST,
  LATE,
  NEED,
  NEED_LISTS,
  NEXT_TEST,
  NO_GPA,
  NORTH_AFRICA_REFUSALS,
  NOT_YOUR_WORK,
  PATTERN,
  SAT_REQUIRED,
  SOCIAL_MEDIA,
  STILL_OPEN,
  TWO_TEACHERS,
  VISA_FEES,
  WASHINGTON_AND_LEE,
  YOUR_MIDNIGHT,
  scoreAwards,
} from "./shared.fr";
import type { GuideWords } from "./types";

export const ALGERIA_GUIDE_FR: GuideWords = {
  slug: "algeria",
  updated: "2026-12-25",
  title: "Étudier aux États-Unis depuis l'Algérie | Karman Prep",
  description:
    "Pour les élèves du bac en Algérie : ce que votre famille peut envoyer légalement, les universités qui couvrent tout, vos notes, un calendrier et le visa.",
  headline: "Entrer dans une université américaine depuis l'Algérie",
  lede: "Commencez par l'argent, car c'est ici le plus difficile. Viennent ensuite vos chances, vos papiers, vos dates et le visa. Pour les élèves du bac, et pour leurs parents.",
  door: "Vous visez les États-Unis ? Lisez notre guide pour les élèves en Algérie",
  back: "Préparer le SAT en Algérie",
  sections: [
    {
      id: "start",
      title: "Très peu de gens l'ont fait",
      blocks: [
        {
          p: "Vous ne connaissez sans doute personne qui soit passé d'un lycée algérien à une université américaine. Dans votre classe, on parle de la France ou du Canada. Quoi que vous ayez entendu sur ces pays, les règles des États-Unis sont différentes : repartez de zéro.",
        },
        {
          p: "C'est possible. C'est aussi difficile, surtout pour une raison. Ce guide commence donc par elle, et non par le dossier.",
        },
      ],
    },
    {
      id: "money",
      title: "La première question : que pouvez-vous envoyer légalement ?",
      blocks: [
        {
          p: "Dans d'autres pays, nous disons aux familles de calculer ce qu'elles peuvent payer. En Algérie, la question est de savoir ce que vous pouvez envoyer. Une famille peut avoir des économies en dinars et ne pas pouvoir payer une facture américaine.",
        },
        {
          points: [
            [
              "L'allocation d'études",
              "Le plafond de la Banque d'Algérie est de [9 000 dinars par mois](https://www.bank-of-algeria.dz/stoodroa/2023/01/instruction072000.pdf), dix mois par an. Cela fait environ 65 $ par mois. La règle date de 2000, et nous n'avons rien trouvé de plus récent. Au-delà, il faut [l'accord préalable de la Banque d'Algérie](https://www.bank-of-algeria.dz/stoodroa/2023/01/instruction0996.pdf). L'allocation est pour les étudiants déjà inscrits et sans bourse : demandez si l'aide de votre université compte comme une bourse. Demandez à votre banque, par écrit, si elle accorde encore l'allocation et comment demander plus.",
            ],
            [
              "Un compte devises",
              "C'est la voie légale la plus claire. Si un parent a un compte devises, [l'argent qui s'y trouve peut être envoyé à l'étranger](https://www.bank-of-algeria.dz/wp-content/uploads/2020/01/note022018.pdf). En 2018, la Banque d'Algérie a demandé aux banques de ne plus faire obstacle aux paiements pour les études. Gardez chaque relevé : l'université américaine et l'agent des visas demanderont d'où vient l'argent.",
            ],
            [
              "Un proche à l'étranger",
              "Quelqu'un en France, au Canada ou dans le Golfe peut payer l'université directement ou être votre garant financier. Cette personne devra montrer ses propres papiers.",
            ],
            [
              "L'allocation touristique n'est pas faite pour cela",
              "Elle ne paie pas les frais de scolarité. Elle est de 750 euros par an, ou 300 si vous avez moins de 19 ans, pour [vos propres dépenses pendant un voyage](https://www.bank-of-algeria.dz/stoodroa/2026/07/Instruction-N%C2%B007-2026-droit-de-change-du-13-07-2026.pdf). La céder à quelqu'un d'autre peut vous valoir des poursuites.",
            ],
          ],
        },
        {
          p: "Si vous n'avez ni devises ni proche qui puisse aider, n'abandonnez pas. Faites votre liste avec des universités qui couvrent tout le coût, et demandez à chacune ce qu'il vous reste à payer. Il reste souvent les billets d'avion, l'assurance et les premières semaines.",
        },
      ],
    },
    {
      id: "cost",
      title: "Les universités qui peuvent couvrir le coût",
      blocks: [
        {
          p: "Nous n'avons trouvé aucune bourse complète, de l'État ou d'une entreprise, qui envoie des élèves d'Algérie aux États-Unis pour un bachelor. L'aide des universités elles-mêmes est la voie à suivre.",
        },
        NEED,
        { points: [...NEED_LISTS, scoreAwards("algeria")] },
        {
          p: "Une bourse qui paie une partie du coût paraît intéressante, mais seulement si vous pouvez envoyer légalement le reste. Pour la plupart des familles ici, les deux premières listes comptent le plus.",
        },
        FULL_NEED,
        { list: [ASK_FOR_AID, FREE_TO_APPLY, FEE_WAIVER, AID_PAPERS, CSS_PROFILE] },
      ],
    },
    {
      id: "chances",
      title: "Quelles sont vos chances ?",
      blocks: [
        {
          p: `Presque personne ne publie de chiffre pour l'Algérie. Nous avons lu les rapports annuels de 40 universités américaines, et aucune n'en donne. Au Royaume-Uni, [160 élèves en Algérie](${UCAS}) ont postulé par la voie habituelle en 2025. Les universités ont fait une offre pour 65 % de ces candidatures, et 60 élèves ont obtenu une place.`,
        },
        ...CHANCES_TABLE,
        {
          p: "Les universités qui couvrent tout sont aussi les plus sélectives. C'est pourquoi vos notes, vos essais et votre score comptent autant, et pourquoi il vaut mieux postuler à plusieurs d'entre elles qu'à une seule.",
        },
      ],
    },
    {
      id: "score",
      title: "Là où un bon score au SAT vous aide",
      blocks: [
        SAT_REQUIRED,
        {
          p: `Un 16 au bac algérien est rare. En 2026, [environ 21 800 candidats](https://news.radioalgerie.dz/fr/node/90187) dans tout le pays ont eu entre 16 et 18, et 1 232 ont eu 18 ou plus. Un lecteur aux États-Unis ne le sait pas. Il peut voir 14 sur 20 et penser à 70 %. Votre score au SAT a le même sens pour lui que celui d'un élève de Boston.`,
        },
        { p: `${WASHINGTON_AND_LEE} Cela vous concerne. ${HARVARD_GRADES}` },
        CORNELL_STUDY,
        {
          p: "Il arrive aussi au bon moment. Vos résultats du bac sortent en juillet, quand toutes les décisions sont prises. Un score au SAT est un résultat extérieur à votre école que vous pouvez envoyer dès l'automne. Il ne remplace ni vos notes, ni vos essais, ni les mots de vos professeurs, mais vous pouvez le préparer, et vous pouvez repasser le test.",
        },
        NEXT_TEST,
        {
          p: `C'est ici que nous intervenons. ${KARMAN_TEST} [Voyez le centre d'Alger et comment payer l'inscription](/sat-prep/algeria/fr#spw-taking).`,
        },
        FREE_TEST_BUTTON,
      ],
    },
    {
      id: "send",
      title: "Ce qu'il faut envoyer depuis une école en Algérie",
      blocks: [
        {
          points: [
            [
              "Vos notes",
              `Envoyez vos bulletins des trois dernières années et votre résultat au BEM. [Houston](https://www.uh.edu/undergraduate-admissions/apply/international/international-freshman/required-secondary-academic-records/) demande les années 9, 10 et 11 tant que vous êtes encore au lycée. ${NO_GPA}`,
            ],
            [
              "Tout en anglais",
              `Votre diplôme et votre relevé de notes du bac sont [délivrés en arabe](https://www.nuffic.nl/en/education-systems/algeria/grades-and-study-results). [Boston University](${BOSTON}) veut une traduction anglaise certifiée devant notaire (« notarized ») avec l'original. Faites traduire vos bulletins maintenant : il ne restera que le bac en juillet.`,
            ],
            [
              "Dites ce que vaut un 16",
              "Demandez à votre école ou à un professeur d'écrire une ligne sur la rareté de vos notes. Eux le savent, le lecteur non.",
            ],
            [
              "L'apostille",
              "L'Algérie [utilise l'apostille depuis le 9 juillet 2026](https://www.aps.dz/en/algeria/national-news/mr1sxdn3-foreign-affairs-ministry-outlines-apostille-process-effective-july-9th) : les anciens conseils sur les cachets d'ambassade ne sont plus à jour. Aucune des pages sur l'Algérie que nous avons lues ne la demande. Ne la payez pas tant qu'une université ne la demande pas.",
            ],
            [
              "Si votre école n'a pas de conseiller d'orientation",
              `${ANY_OFFICIAL} Le proviseur ou le directeur peut s'en charger. Il peut écrire en arabe ou en français, et il faudra alors une traduction.`,
            ],
            ["Vos professeurs", TWO_TEACHERS],
            [
              "Vos activités",
              `${ACTIVITIES} Réparer les téléphones du quartier, aider sur la terre de vos grands-parents ou tenir une page en ligne : tout cela a sa place.`,
            ],
            [
              "L'anglais",
              `Prévoyez un test. [Texas State](${TEXAS_STATE}) en demande un à tous les titulaires d'un bac algérien, et la plupart des universités en veulent un quand vos cours étaient en arabe ou en français.`,
            ],
          ],
        },
      ],
    },
    {
      id: "essay",
      title: "Écrire votre essai",
      blocks: [
        {
          p: "Personne ne le notera sur 20. Vous n'avez pas besoin de longues phrases ni d'une citation célèbre. Racontez une chose que vos notes ne laissent pas deviner : quelque chose que vous avez construit, une décision que vous avez prise sans l'aide de personne, un endroit où vous allez quand la maison est trop bruyante.",
        },
        {
          p: `Si votre anglais vous semble limité, utilisez-le quand même. Ce qui leur plaît, c'est un texte clair et simple. Écrivez-le vous-même, lisez-le à voix haute, et ne demandez à un professeur que de le relire. ${NOT_YOUR_WORK}`,
        },
      ],
    },
    {
      id: "when",
      title: "Que faire, et quand",
      blocks: [
        {
          p: `Ce calendrier s'adresse aux élèves qui sont aujourd'hui en deuxième année secondaire et qui entreront à l'université à la rentrée 2028. ${PATTERN}`,
        },
        {
          calendar: [
            [
              "Cet hiver",
              "Posez la question de l'argent à la maison. Passez un SAT blanc pour connaître votre score de départ.",
            ],
            [
              "Printemps 2027",
              "Passez le SAT une première fois, à [une date qui convient à votre année scolaire](/sat-prep/algeria/fr#spw-taking).",
            ],
            [
              "Été 2027",
              "Faites traduire trois ans de notes. Choisissez 8 à 10 universités. Écrivez un premier jet de votre essai principal. Demandez une lettre à deux professeurs.",
            ],
            ...APPLYING,
            ["1er mai 2028", "Date limite pour accepter une offre, et une seule."],
            [
              "La semaine où vous acceptez",
              "Demandez votre I-20, le formulaire nécessaire pour le visa, et prenez rendez-vous pour l'entretien. N'attendez pas le bac.",
            ],
            [
              "Juin et juillet 2028",
              "Le bac, puis vos résultats. Faites-les traduire et envoyer aussitôt.",
            ],
          ],
        },
        YOUR_MIDNIGHT,
      ],
    },
    {
      id: "late",
      title: "Si vous êtes déjà en terminale",
      until: LATE_UNTIL,
      blocks: [
        STILL_OPEN,
        { list: LATE },
        {
          p: "Lisez cette liste en pensant à la question de l'argent. Un oui facile d'une université que vous ne pouvez pas payer n'est pas une offre utilisable.",
        },
        {
          p: "Le temps manque aussi. En décembre 2026, l'attente pour un entretien étudiant à Alger était d'environ trois mois : une offre reçue en juin arriverait probablement trop tard pour août. Attendre un an est ici un vrai choix. Vous aurez le bac en main, le temps d'améliorer votre score, et toutes les dates limites de l'aide seront encore devant vous.",
        },
      ],
    },
    {
      id: "visa",
      title: "Le visa",
      blocks: [
        {
          p: `Une offre n'est pas un visa. Nous n'avons trouvé aucun taux de refus pour l'Algérie seule. ${NORTH_AFRICA_REFUSALS} Préparez-vous à expliquer, avec vos propres mots, pourquoi vous avez choisi cette université, qui paie et où se trouve cet argent, et ce que vous ferez après. ${DEPOSIT}`,
        },
        VISA_FEES,
        {
          list: [
            "**Prenez rendez-vous avant le bac.** En décembre 2026, l'attente pour un entretien étudiant à Alger était d'[environ trois mois](https://www.visainterviews.com/guides/international-student-visas/f1-visa-wait-times). Les visiteurs attendent beaucoup moins : ne confondez pas les deux chiffres.",
            APPLY_SOON,
            "**Préparez-vous en anglais.** Il vous faut [un anglais suffisant pour vos études](https://www.ecfr.gov/current/title-22/chapter-I/subchapter-E/part-41/subpart-G/section-41.61), et l'agent voudra peut-être l'entendre.",
            "**La caution de visa n'est pas pour les étudiants.** Elle concerne [les visas de visiteur](https://www.govinfo.gov/content/pkg/FR-2026-08-03/html/2026-15726.htm). Un parent d'Algérie qui veut voyager avec vous pourrait devoir déposer de 10 000 à 20 000 $.",
            "**Si vous avez moins de 19 ans au moment du départ, les règles pour les mineurs s'appliquent encore à la frontière.** Pour voyager sans vos parents, il vous faut [une autorisation du parent qui est votre tuteur légal](https://www.algerie360.com/autorisation-parentale-algerie-enfant-mineur/). C'est en général votre père, mais cela peut être votre mère, par exemple après un divorce. L'APC ou un commissariat de police peut la légaliser.",
            "**Si vous êtes un homme, gardez vos papiers du service national en règle.** Vous [vous faites recenser auprès de votre commune](https://www.mdn.dz/site_principal/sommaire/service/recensement29_fr.php) l'année de vos 17 ans. À partir de 19 ans, les étudiants peuvent demander un sursis, à renouveler chaque année avec un certificat de scolarité.",
            SOCIAL_MEDIA,
            FOUR_YEARS,
            `**Les règles changent vite.** Le jour de notre vérification, l'Algérie n'était pas sur la [liste américaine des interdictions d'entrée](${TRAVEL_BAN}). Lisez la [page de l'ambassade des États-Unis](https://dz.usembassy.gov/visas/) avant de payer quoi que ce soit.`,
          ],
        },
      ],
    },
    {
      id: "help",
      title: "L'aide gratuite, et de qui se méfier",
      blocks: [
        {
          p: "EducationUSA est le service d'orientation du gouvernement américain. [Sa page régionale](https://sites.google.com/educationusa.org/educationusamiddleeast/home) indique un seul centre pour l'Algérie, à l'ambassade des États-Unis à Alger. Écrivez à algiers@educationusa.org, dites ce que votre famille peut envoyer légalement, et demandez quelles universités seraient réalistes pour vous. Demandez si vous pouvez parler arabe ou français.",
        },
        ...AGENTS,
        {
          p: "Les fausses agences sont un problème connu à Alger. En 2026, l'ambassade d'Allemagne [a mis en garde les demandeurs de ses visas](https://observalgerie.com/2026/03/12/immigration/arnaques-aux-visas-lambassade-dallemagne-en-algerie-met-en-garde/) contre de fausses agences qui proposent des résultats rapides, puis prennent leur argent et leurs données personnelles.",
        },
        CHECK_THE_COLLEGE,
      ],
    },
    {
      id: "week",
      title: "Que faire cette semaine",
      blocks: [
        {
          list: [
            "Demandez à la maison : avons-nous des devises à la banque, ou un proche à l'étranger qui pourrait aider ?",
            "Notez 8 à 10 universités, en commençant par celles qui couvrent entièrement vos besoins.",
            "Écrivez à EducationUSA à Alger.",
            "Rassemblez trois ans de notes et votre BEM, et demandez un devis à un traducteur.",
            "Passez un SAT blanc complet, pour que votre plan parte d'un vrai chiffre.",
          ],
        },
        ...CLOSING,
      ],
    },
  ],
};
