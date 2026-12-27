// Morocco's guide in French. Sources: the English one's (morocco.ts), whose links it shares.
import { BOSTON, OFFICE, TEXAS_STATE } from "./morocco";
import { LATE_UNTIL, TRAVEL_BAN, UCAS } from "./shared";
import {
  ACTIVITIES,
  AFTER_YES,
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
  ENGLISH_YEARS,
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
  SAME_MONEY,
  SAT_REQUIRED,
  SOCIAL_MEDIA,
  STILL_OPEN,
  TWO_TEACHERS,
  UC,
  UC_COST,
  UC_NO_SAT,
  VISA_FEES,
  WASHINGTON_AND_LEE,
  YOUR_MIDNIGHT,
  scoreAwards,
} from "./shared.fr";
import type { GuideWords } from "./types";

export const MOROCCO_GUIDE_FR: GuideWords = {
  slug: "morocco",
  updated: "2026-12-25",
  title: "Étudier aux États-Unis depuis le Maroc | Karman Prep",
  description:
    "Bac marocain, bac français ou école américaine : vos chances, l'aide, la lecture de vos notes, les règles de l'Office des Changes, un calendrier et le visa.",
  headline: "Entrer dans une université américaine depuis le Maroc",
  lede: "Vos chances, qui paie, comment vos notes sont lues et comment votre famille peut envoyer l'argent. Pour les élèves du bac marocain, du bac français ou d'une école américaine, et pour leurs parents.",
  door: "Vous visez les États-Unis ? Lisez notre guide pour les élèves au Maroc",
  back: "Préparer le SAT au Maroc",
  sections: [
    {
      id: "start",
      title: "Quand tous les autres regardent vers la France",
      blocks: [
        {
          p: "Dans la plupart des lycées, on parle de prépa, de médecine ou de Campus France. Si vous dites « les États-Unis », on vous demande comment vous allez payer et qui vous connaissez là-bas. Ce sont deux bonnes questions, et ce guide essaie d'y répondre.",
        },
        {
          p: "Vous partez aussi avec un avantage. Si vous préparez le bac marocain, l'examen régional vous donne une note officielle un an avant la fin du lycée, et elle compte pour un quart du bac. Si vous préparez le bac français, les épreuves anticipées de première jouent le même rôle. Quand vous postulez à l'automne, vous avez déjà un vrai résultat à montrer. Dans beaucoup de pays, les élèves n'en ont pas.",
        },
      ],
    },
    {
      id: "chances",
      title: "Quelles sont vos chances ?",
      blocks: [
        {
          p: `Nous avons lu les rapports annuels de 40 universités américaines, et aucune ne dit combien d'élèves elle admet depuis le Maroc. L'${UC} le fait, mais les nombres sont minuscules. Pour la rentrée 2025, elle montre 22 candidats d'une seule école au Maroc, et 7 ont été admis sur au moins un de ses campus. C'est trop peu pour vous apprendre quoi que ce soit sur vous. ${UC_COST} ${UC_NO_SAT}`,
        },
        {
          p: `Si vous pensez aussi au Royaume-Uni, [545 élèves au Maroc](${UCAS}) y ont postulé par la voie habituelle en 2025. Les universités ont fait une offre pour 62 % de ces candidatures, et 155 élèves ont obtenu une place.`,
        },
        ...CHANCES_TABLE,
      ],
    },
    {
      id: "score",
      title: "Là où un bon score au SAT vous aide",
      blocks: [
        SAT_REQUIRED,
        {
          p: `Vos notes sont sur 20, et les universités américaines ne les lisent pas toutes de la même façon. [Texas State](${TEXAS_STATE}) lit un 14 comme un B et un 16 comme un A. Quelqu'un qui n'a jamais vu un bulletin marocain peut croire que 14 sur 20 est une note faible, alors que vous savez le travail qu'il y a derrière. Votre score au SAT n'a pas besoin d'explication.`,
        },
        {
          p: `${WASHINGTON_AND_LEE} Si vous préparez le bac marocain ou le bac français, cela vous concerne. ${HARVARD_GRADES}`,
        },
        CORNELL_STUDY,
        {
          p: "Un score ne remplace ni vos notes, ni vos essais, ni les mots de vos professeurs. Mais une fois la note du régional tombée, elle ne bouge plus. Votre score au SAT, si : vous pouvez le préparer, et vous pouvez repasser le test.",
        },
        NEXT_TEST,
        {
          p: `C'est ici que nous intervenons. ${KARMAN_TEST} [Voyez les dates du test qui évitent le régional et le bac](/sat-prep/morocco/fr#spw-taking).`,
        },
        FREE_TEST_BUTTON,
      ],
    },
    {
      id: "cost",
      title: "Payer ses études",
      blocks: [
        {
          p: "Nous n'avons trouvé aucune bourse complète, de l'État ou d'une fondation, qui envoie des élèves du Maroc aux États-Unis pour un bachelor. L'argent vient des universités elles-mêmes. Le choix des universités compte donc plus que tout le reste dans cette partie.",
        },
        NEED,
        { points: [...NEED_LISTS, scoreAwards("morocco")] },
        FULL_NEED,
        { list: [ASK_FOR_AID, FREE_TO_APPLY, FEE_WAIVER, AID_PAPERS, CSS_PROFILE] },
      ],
    },
    {
      id: "money",
      title: "Envoyer l'argent : l'Office des Changes",
      blocks: [
        {
          p: `Beaucoup de familles pensent que les frais de scolarité sont difficiles à envoyer. Les [règles de 2026](${OFFICE}) sont plus généreuses qu'on ne le croit :`,
        },
        {
          points: [
            [
              "Les frais de scolarité",
              "Votre banque peut envoyer le montant total de la facture de l'université. Une lettre d'admission suffit, même conditionnelle.",
            ],
            [
              "Les frais de séjour",
              "Jusqu'à 15 000 DH par mois, et plus si l'université indique par écrit un montant plus élevé. Votre banque peut envoyer jusqu'à 12 mois d'avance, ou 4 mois si vous n'avez qu'une attestation de préinscription. Des pages plus anciennes indiquent moins.",
            ],
            [
              "Le loyer",
              "Le montant du bail. Si vous logez sur le campus, demandez à l'université une page qui sépare le logement et les repas en deux montants.",
            ],
            [
              "Une seule banque",
              "Vous choisissez une banque où domicilier votre dossier, et elle seule peut payer. Renouvelez les papiers chaque année.",
            ],
            [
              "La règle des quatre mois",
              "Si vous commencez avec une attestation de préinscription, vous avez quatre mois à partir du premier paiement pour apporter la preuve de votre inscription. Notez la date avant de prendre l'avion.",
            ],
          ],
        },
      ],
    },
    {
      id: "send",
      title: "Ce qu'il faut envoyer depuis une école au Maroc",
      blocks: [
        {
          points: [
            [
              "Vos notes",
              `Les universités veulent en général vos bulletins des trois dernières années, puis votre bac. [Houston](https://www.uh.edu/undergraduate-admissions/apply/international/international-freshman/required-secondary-academic-records/) demande les années 9, 10 et 11 tant que vous êtes encore au lycée. Envoyez aussi vos résultats du régional. ${NO_GPA}`,
            ],
            [
              "Les papiers en français doivent être traduits",
              `Ceux en arabe aussi. [Boston University](${BOSTON}) veut une traduction anglaise certifiée devant notaire (« notarized ») avec l'original. Vérifiez ce que chaque université accepte avant de payer un traducteur.`,
            ],
            [
              "Les coefficients",
              "Aux États-Unis, personne ne s'y attend. Demandez à votre école d'ajouter une ligne qui dit quelles matières comptent le plus dans votre filière.",
            ],
            [
              "Si vous préparez le bac français",
              "Envoyez vos bulletins de troisième, de seconde et de première, avec des notes prévisionnelles. Certaines universités donnent des crédits pour une spécialité réussie : posez la question.",
            ],
            [
              "L'apostille",
              "Aucune des pages sur le Maroc que nous avons lues ne la demande. Ne la payez pas tant qu'une université ne la demande pas.",
            ],
            [
              "Si votre école n'a pas de conseiller d'orientation",
              `${ANY_OFFICIAL} Le proviseur ou le directeur peut s'en charger. Allez le voir tôt, et proposez de lui expliquer le formulaire.`,
            ],
            ["Vos professeurs", TWO_TEACHERS],
            [
              "Vos activités",
              `${ACTIVITIES} Aider dans le commerce familial, entraîner les plus jeunes du quartier ou traduire des papiers pour vos grands-parents : tout cela a sa place.`,
            ],
            [
              "L'anglais",
              `Si votre école enseigne en arabe ou en français, prévoyez un test. [Texas State](${TEXAS_STATE}) en demande un à tous les titulaires d'un bac marocain. ${ENGLISH_YEARS} Cela peut vous aider si vous êtes dans une école américaine.`,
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
          p: "Oubliez la dissertation. Pas de thèse, d'antithèse ni de synthèse ici, et pas besoin de citer qui que ce soit. Un essai américain ressemble plutôt à une histoire que vous raconteriez à des amis : un moment, ce que vous avez fait, ce que vous en pensez maintenant.",
        },
        {
          p: `Vous vivez sans doute dans trois langues, ou quatre, et vous passez de l'une à l'autre sans y penser. C'est normal pour vous et intéressant pour quelqu'un d'autre, si vous le montrez dans une petite scène. Écrivez une première version dans la langue qui vous vient facilement, puis racontez-la de nouveau vous-même, en anglais simple. ${NOT_YOUR_WORK}`,
        },
      ],
    },
    {
      id: "when",
      title: "Que faire, et quand",
      blocks: [
        {
          p: `Ce calendrier s'adresse aux élèves qui sont aujourd'hui en première année du bac et qui entreront à l'université à la rentrée 2028. ${PATTERN}`,
        },
        {
          calendar: [
            ["Cet hiver", "Passez un SAT blanc pour connaître votre score de départ."],
            [
              "Printemps 2027",
              "Préparez d'abord le régional. C'est un quart de votre bac. Passez ensuite le SAT à [une date qui l'évite](/sat-prep/morocco/fr#spw-taking).",
            ],
            [
              "Été 2027",
              "Faites traduire vos résultats du régional et trois ans de bulletins. Choisissez 8 à 10 universités. Écrivez un premier jet de votre essai principal. Demandez une lettre à deux professeurs.",
            ],
            ...APPLYING,
            ["1er mai 2028", "Date limite pour accepter une offre, et une seule."],
            [
              AFTER_YES[0],
              `${AFTER_YES[1]} Ouvrez votre dossier à la banque avec la lettre d'admission.`,
            ],
            [
              "Juin 2028",
              "L'examen national. Envoyez vos notes finales dès leur sortie. En 2026, les résultats sont tombés le 17 juin.",
            ],
          ],
        },
        YOUR_MIDNIGHT,
      ],
    },
    {
      id: "late",
      title: "Si vous êtes déjà en dernière année",
      until: LATE_UNTIL,
      blocks: [
        STILL_OPEN,
        { list: LATE },
        {
          p: "Vos résultats du bac devraient arriver à temps. En 2026, ils sont sortis le 17 juin, et le 11 juillet après le rattrapage. C'est le visa qui prend du temps : demandez votre I-20 dès que vous acceptez, sans attendre juin.",
        },
        {
          p: "La plupart des grandes bourses ferment au plus tard en février. Attendre un an est aussi un vrai choix : cela vous laisse le temps de viser un meilleur score, de faire une meilleure liste et de respecter toutes les dates limites.",
        },
      ],
    },
    {
      id: "visa",
      title: "Le visa",
      blocks: [
        {
          p: `Une offre n'est pas un visa. Nous n'avons trouvé aucun taux de refus pour le Maroc seul. ${NORTH_AFRICA_REFUSALS} Préparez-vous à expliquer, avec vos propres mots, pourquoi vous avez choisi cette université, comment vous allez payer et ce que vous ferez après. ${DEPOSIT}`,
        },
        VISA_FEES,
        {
          list: [
            APPLY_SOON,
            "**Les entretiens ont lieu au consulat de Casablanca,** pas à l'ambassade à Rabat. En décembre 2026, l'attente pour les étudiants était d'[environ un mois](https://www.visainterviews.com/guides/international-student-visas/f1-visa-wait-times).",
            "**Préparez-vous en anglais.** Il vous faut [un anglais suffisant pour vos études](https://www.ecfr.gov/current/title-22/chapter-I/subchapter-E/part-41/subpart-G/section-41.61), et l'agent voudra peut-être l'entendre.",
            SAME_MONEY,
            SOCIAL_MEDIA,
            FOUR_YEARS,
            "**Si vous êtes un homme, répondez au recensement du service militaire** si vous recevez l'avis. Les études sont [un motif d'exemption](https://adala.justice.gov.ma/api/uploads/2025/10/22/dahir%20n%C2%B0%201-19-03%20portant%20promulgation%20de%20la%20loi%20n%C2%B0%2044-18%20relative%20au%20service%20militaire-1761130206928.pdf), et il vous faudra un certificat de scolarité. Vous pouvez encore être appelé après la fin de vos études.",
            `**C'est votre passeport qui compte.** Le jour de notre vérification, le Maroc n'était pas sur la [liste américaine des interdictions d'entrée](${TRAVEL_BAN}), mais plusieurs pays d'Afrique de l'Ouest y étaient. Si vous étudiez ici avec un autre passeport, cherchez ce pays. Lisez ensuite la [page de l'ambassade des États-Unis](https://ma.usembassy.gov/visas/) avant de payer quoi que ce soit.`,
          ],
        },
      ],
    },
    {
      id: "help",
      title: "L'aide gratuite, et de qui se méfier",
      blocks: [
        {
          p: "EducationUSA est le service d'orientation du gouvernement américain. [Sa page régionale](https://sites.google.com/educationusa.org/educationusamiddleeast/home) indique un seul centre pour le Maroc, à Casablanca. Il a déménagé : écrivez d'abord à casablanca@educationusa.org. Demandez où aller, et si vous pouvez parler français ou arabe.",
        },
        ...AGENTS,
        CHECK_THE_COLLEGE,
      ],
    },
    {
      id: "week",
      title: "Que faire cette semaine",
      blocks: [
        {
          list: [
            "Parlez-en en famille et mettez-vous d'accord sur ce que vous pouvez payer chaque année.",
            "Notez 8 à 10 universités qui pourraient couvrir le reste : quelques-unes difficiles d'accès, quelques-unes de niveau intermédiaire, et deux qui vous admettraient probablement.",
            "Retrouvez vos bulletins des trois dernières années et scannez-les.",
            "Demandez à votre école qui pourrait envoyer vos notes et écrire votre lettre de recommandation.",
            "Passez un SAT blanc complet, pour que votre plan parte d'un vrai chiffre.",
          ],
        },
        ...CLOSING,
      ],
    },
  ],
};
