// Tunisia's guide in French. Sources: the English one's (tunisia.ts), whose links it shares.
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
  VISA_FEES,
  WASHINGTON_AND_LEE,
  YOUR_MIDNIGHT,
  scoreAwards,
} from "./shared.fr";
import { BOSTON, CENTRAL_BANK, TEXAS_STATE } from "./tunisia";
import type { GuideWords } from "./types";

export const TUNISIA_GUIDE_FR: GuideWords = {
  slug: "tunisia",
  updated: "2026-12-25",
  title: "Étudier aux États-Unis depuis la Tunisie | Karman Prep",
  description:
    "Pour les élèves du bac en Tunisie : vos chances, l'aide, le plafond de la Banque centrale, les agences agréées, vos notes, un calendrier et le visa.",
  headline: "Entrer dans une université américaine depuis la Tunisie",
  lede: "Vos chances, qui paie, la règle bancaire qui surprend les familles, et ce qu'il faut faire avant le bac. Pour les élèves du bac tunisien ou français, et pour leurs parents.",
  door: "Vous visez les États-Unis ? Lisez notre guide pour les élèves en Tunisie",
  back: "Préparer le SAT en Tunisie",
  sections: [
    {
      id: "start",
      title: "Votre bac ne dure que quelques jours en juin",
      blocks: [
        {
          p: "En Tunisie, votre moyenne au bac vient presque entièrement de l'examen. Une université américaine lit les choses dans l'autre sens. Elle regarde vos quatre années de lycée, vos essais et ce que disent vos professeurs, et elle décide des mois avant le bac.",
        },
        {
          p: "Cela peut être une bonne nouvelle. Si vous travaillez avec régularité mais que les examens vous stressent, quatre ans de notes en disent plus qu'une semaine. Cela veut dire aussi que les devoirs de contrôle et de synthèse de cette année comptent plus qu'on ne le croit autour de vous.",
        },
      ],
    },
    {
      id: "chances",
      title: "Quelles sont vos chances ?",
      blocks: [
        {
          p: `Presque personne ne publie de chiffre pour la Tunisie. Nous avons lu les rapports annuels de 40 universités américaines, et aucune n'en donne. Au Royaume-Uni, [80 élèves en Tunisie](${UCAS}) ont postulé par la voie habituelle en 2025. Les universités ont fait une offre pour 56 % de ces candidatures, et 20 élèves ont obtenu une place.`,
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
          p: `Si vous préparez le bac tunisien, vous n'aurez pas encore de résultat national au moment de postuler, car l'examen est encore loin. Un score au SAT peut combler ce vide. Il est aussi plus facile à lire qu'une note sur 20 : [Texas State](${TEXAS_STATE}) compte un 14 comme un B, et une autre université peut le voir autrement.`,
        },
        {
          p: `${WASHINGTON_AND_LEE} Si vous préparez le bac tunisien ou le bac français, cela vous concerne. ${HARVARD_GRADES}`,
        },
        CORNELL_STUDY,
        {
          p: "Un score ne remplace ni vos notes, ni vos essais, ni les mots de vos professeurs. Mais les notes de l'an dernier ne bougent plus. Votre score au SAT, si : vous pouvez le préparer, et vous pouvez repasser le test.",
        },
        NEXT_TEST,
        {
          p: `C'est ici que nous intervenons. ${KARMAN_TEST} [Voyez la date du printemps qui évite le bac](/sat-prep/tunisia/fr#spw-taking), et les centres de Tunis et de Sousse.`,
        },
        FREE_TEST_BUTTON,
      ],
    },
    {
      id: "cost",
      title: "Payer ses études",
      blocks: [
        {
          p: "La Tunisie donne des bourses à l'étranger à ses meilleurs bacheliers, mais en 2026 [aucune n'était pour les États-Unis](https://www.webdo.tn/fr/actualite/national/bac-2026-155-bourses-dexcellence-pour-etudier-en-france-en-allemagne-et-en-tunisie/397402/). Nous n'avons trouvé aucune autre bourse complète pour un bachelor là-bas. L'argent vient des universités elles-mêmes.",
        },
        NEED,
        { points: [...NEED_LISTS, scoreAwards("tunisia")] },
        FULL_NEED,
        { list: [ASK_FOR_AID, FREE_TO_APPLY, FEE_WAIVER, AID_PAPERS, CSS_PROFILE] },
      ],
    },
    {
      id: "money",
      title: "La règle bancaire qui surprend les familles",
      blocks: [
        {
          p: `Les [règles de la Banque centrale](${CENTRAL_BANK}) séparent les frais de scolarité et les frais de séjour. Pour les frais de scolarité, il n'y a pas de plafond fixe. Pour les frais de séjour, il y en a un.`,
        },
        {
          points: [
            [
              "Les frais de scolarité",
              "Votre banque peut envoyer le montant de la facture directement à l'université.",
            ],
            [
              "Les frais de séjour",
              "Jusqu'à 4 000 dinars par mois pendant dix mois, et 6 000 dinars par an pour l'installation. Au total, cela fait environ 14 650 $ par an. Dans beaucoup d'universités américaines, une chambre et les repas coûtent plus. Si vous obtenez une bourse, la banque la déduit de ce montant : demandez comment elle traitera l'aide de votre université.",
            ],
            [
              "Mois par mois",
              "En principe, la banque ne peut pas envoyer les frais de séjour d'avance. Avant le début des cours, seuls les 6 000 dinars d'installation peuvent partir. Les universités américaines facturent souvent le logement et les repas au semestre : demandez à la vôtre un paiement mensuel avant d'accepter. Il y a une exception : une lettre de l'université qui dit que l'argent doit arriver d'avance, et un compte bloqué à l'étranger pour le recevoir. Demandez à votre banque si cela peut marcher pour vous.",
            ],
            [
              "On ne mélange pas les deux",
              "Le logement et les repas ne peuvent pas passer dans le paiement des frais de scolarité, et les factures américaines mettent souvent tout sur une page. Demandez à l'université une facture avec seulement les frais de scolarité et les frais obligatoires, et regardez le prix du logement avant de choisir. Pour dépasser le plafond, votre banque doit d'abord demander l'autorisation de la Banque centrale.",
            ],
            [
              "Une banque, un dossier",
              "Ouvrez (« domiciliez ») un dossier d'études dans une seule banque et renouvelez-le chaque année. Les règles couvrent aussi les élèves qui n'ont pas encore le bac. Apportez votre lettre d'admission ou votre certificat de préinscription à la banque et demandez l'ouverture du dossier au printemps, pour pouvoir payer un acompte.",
            ],
            [
              "Trois mois",
              "Si vous commencez avec un certificat de préinscription, vous avez trois mois à partir du début de l'année d'études pour apporter la preuve de votre inscription.",
            ],
            [
              "Si le visa est refusé",
              "La famille doit lancer les démarches pour récupérer l'argent dans les 15 jours ouvrables, puis le rapatrier dans les 60 jours suivant sa réception. La même règle s'applique si vous abandonnez vos études. Renseignez-vous donc sur les remboursements avant de payer quoi que ce soit.",
            ],
          ],
        },
      ],
    },
    {
      id: "send",
      title: "Ce qu'il faut envoyer depuis une école en Tunisie",
      blocks: [
        {
          points: [
            [
              "Vos notes",
              `La Tunisie compte 13 années d'école et le formulaire américain 12 : demandez à chaque université comment inscrire les vôtres. [Houston](https://www.uh.edu/undergraduate-admissions/apply/international/international-freshman/required-secondary-academic-records/) demande les années 9, 10 et 11 tant que vous êtes encore au lycée. En suivant les numéros, cela commence avec votre 9e année de base. ${NO_GPA}`,
            ],
            [
              "Les papiers en français doivent être traduits",
              `Ceux en arabe aussi. [Boston University](${BOSTON}) veut une traduction anglaise certifiée devant notaire (« notarized ») avec l'original. Vérifiez ce que chaque université accepte avant de payer un traducteur.`,
            ],
            [
              "Expliquez à quel point le bac est difficile",
              "En 2026, seulement [environ la moitié des candidats](https://businessnews.com.tn/2026/07/09/bac-2026-plus-de-23-000-candidats-repeches-le-taux-de-reussite-final-franchit-les-50/1409524/) avaient réussi, même après la session de contrôle. Demandez à votre école ou à un professeur de dire ce que valent vos notes là où vous êtes.",
            ],
            [
              "Si vous préparez le bac français",
              "Envoyez vos bulletins de troisième, de seconde et de première, avec des notes prévisionnelles. Certaines universités donnent des crédits pour une spécialité réussie : posez la question.",
            ],
            [
              "L'apostille",
              "Aucune des pages sur la Tunisie que nous avons lues ne la demande. Ne la payez pas tant qu'une université ne la demande pas.",
            ],
            [
              "Si votre école n'a pas de conseiller d'orientation",
              `${ANY_OFFICIAL} Le directeur de votre lycée peut s'en charger. Allez le voir tôt, et proposez de lui expliquer le formulaire.`,
            ],
            ["Vos professeurs", TWO_TEACHERS],
            [
              "Vos activités",
              `${ACTIVITIES} Le club de robotique compte. Aider à la récolte des olives, garder un cousin ou réparer les ordinateurs de la famille aussi.`,
            ],
            [
              "L'anglais",
              `Si votre école enseigne en arabe et en français, prévoyez un test. [Texas State](${TEXAS_STATE}) en demande un à tous les titulaires d'un bac tunisien.`,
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
          p: "Ce n'est pas une copie de philosophie. Personne n'attend une introduction, une problématique et deux parties. On veut entendre quelqu'un parler. Commencez au milieu de quelque chose qui s'est passé, et racontez-le simplement : le soir où Internet est tombé en panne et où vous avez rétabli la connexion, la blague que votre famille raconte encore sur vous, la matière que vous faisiez semblant d'aimer.",
        },
        {
          p: `Écrivez une première version en arabe ou en français si c'est plus facile, puis racontez-la de nouveau vous-même, en anglais simple. Lisez-la à voix haute. Un professeur peut vérifier la grammaire, mais personne d'autre ne doit l'écrire. ${NOT_YOUR_WORK}`,
        },
      ],
    },
    {
      id: "when",
      title: "Que faire, et quand",
      blocks: [
        {
          p: `Ce calendrier s'adresse aux élèves qui sont aujourd'hui en troisième année secondaire et qui entreront à l'université à la rentrée 2028. ${PATTERN}`,
        },
        {
          calendar: [
            ["Cet hiver", "Passez un SAT blanc pour connaître votre score de départ."],
            [
              "Printemps 2027",
              "Passez le SAT une première fois, à [une date qui convient à votre année scolaire](/sat-prep/tunisia/fr#spw-taking).",
            ],
            [
              "Été 2027",
              "Faites traduire vos notes. Choisissez 8 à 10 universités. Écrivez un premier jet de votre essai principal. Demandez une lettre à deux professeurs.",
            ],
            ...APPLYING,
            ["1er mai 2028", "Date limite pour accepter une offre, et une seule."],
            [
              AFTER_YES[0],
              `${AFTER_YES[1]} Ouvrez votre dossier d'études à la banque. N'attendez pas le bac.`,
            ],
            ["Juin 2028", "Le bac. Envoyez vos résultats dès que vous les avez."],
          ],
        },
        YOUR_MIDNIGHT,
      ],
    },
    {
      id: "late",
      title: "Si vous êtes déjà en année du bac",
      until: LATE_UNTIL,
      blocks: [
        STILL_OPEN,
        { list: LATE },
        {
          p: "Vos résultats du bac devraient arriver avant le début des cours : en 2026, ils sont sortis le 20 juin, et le 9 juillet après la session de contrôle. C'est le visa qui est lent. Si vous attendiez vos résultats pour prendre rendez-vous, l'entretien pourrait tomber après le premier jour de cours.",
        },
        {
          p: "Attendre un an est aussi un vrai choix, car la plupart des grandes bourses ferment au plus tard en février. Si vous êtes un homme, renseignez-vous d'abord auprès du centre de recrutement et de mobilisation. Un responsable du ministère de la Défense [a dit en décembre 2026](https://www.webdo.tn/fr/actualite/national/service-national-les-jeunes-nes-en-2006-appeles-a-regulariser-leur-situation-en-decembre/407967/) que quelqu'un qui arrête ses études puis les reprend ne peut pas obtenir de sursis pour cette seule raison.",
        },
      ],
    },
    {
      id: "visa",
      title: "Le visa",
      blocks: [
        {
          p: `Une offre n'est pas un visa. Nous n'avons trouvé aucun taux de refus pour la Tunisie seule. ${NORTH_AFRICA_REFUSALS} Préparez-vous à expliquer, avec vos propres mots, pourquoi vous avez choisi cette université, comment vous allez payer et ce que vous ferez après. ${DEPOSIT}`,
        },
        VISA_FEES,
        {
          list: [
            APPLY_SOON,
            "**Les entretiens ont lieu à l'ambassade des États-Unis à Tunis.** En décembre 2026, l'attente pour les étudiants était d'[environ deux mois](https://www.visainterviews.com/guides/international-student-visas/f1-visa-wait-times).",
            "**Préparez-vous en anglais.** Il vous faut [un anglais suffisant pour vos études](https://www.ecfr.gov/current/title-22/chapter-I/subchapter-E/part-41/subpart-G/section-41.61), et l'agent voudra peut-être l'entendre.",
            SAME_MONEY,
            "**La caution de visa n'est pas pour les étudiants.** Elle concerne [les visas de visiteur](https://www.govinfo.gov/content/pkg/FR-2026-08-03/html/2026-15726.htm), et la Tunisie a rejoint la liste en avril 2026. Un parent qui veut voyager avec vous pourrait devoir déposer de 10 000 à 20 000 $.",
            SOCIAL_MEDIA,
            FOUR_YEARS,
            `**Les règles changent vite.** Le jour de notre vérification, la Tunisie n'était pas sur la [liste américaine des interdictions d'entrée](${TRAVEL_BAN}). Lisez la [page de l'ambassade des États-Unis](https://tn.usembassy.gov/visas/) avant de payer quoi que ce soit.`,
          ],
        },
      ],
    },
    {
      id: "help",
      title: "L'aide gratuite, et de qui se méfier",
      blocks: [
        {
          p: "EducationUSA est le service d'orientation du gouvernement américain. En Tunisie, il est installé chez AMIDEAST à Tunis, et [sa propre liste](https://sites.google.com/educationusa.org/educationusamiddleeast/home) donne l'adresse où écrire. AMIDEAST à Sousse pourra peut-être aider aussi. AMIDEAST vend également des cours et des tests : précisez bien que vous cherchez EducationUSA. Écrivez à tunisia@educationusa.org, et demandez si vous pouvez parler français ou arabe.",
        },
        ...AGENTS,
        {
          p: "La Tunisie vous donne un moyen de vérifier. En juin 2025, le ministère de l'Enseignement supérieur [a publié une liste de 26 agences agréées](https://www.webdo.tn/fr/actualite/national/tunisie-etudes-a-letranger-alerte-sur-les-bureaux-non-agrees/378536/) et a mis les familles en garde contre toutes les autres. Cherchez la liste la plus récente sur mes.tn avant de payer qui que ce soit. Même agréée, une agence ne peut pas vous faire admettre.",
        },
        CHECK_THE_COLLEGE,
        {
          p: "Si vous pensez revenir et utiliser votre diplôme au pays, lisez avant de partir les règles du ministère sur l'équivalence des diplômes étrangers.",
        },
      ],
    },
    {
      id: "week",
      title: "Que faire cette semaine",
      blocks: [
        {
          list: [
            "Parlez-en en famille et mettez-vous d'accord sur ce que vous pouvez payer chaque année, pour la scolarité et pour la vie sur place.",
            "Notez 8 à 10 universités qui pourraient couvrir le reste : quelques-unes difficiles d'accès, quelques-unes de niveau intermédiaire, et deux qui vous admettraient probablement.",
            "Cherchez le prix du logement et des repas dans chacune, et comparez-le au plafond de la banque.",
            "Demandez à votre école qui pourrait envoyer vos notes et écrire votre lettre de recommandation.",
            "Passez un SAT blanc complet, pour que votre plan parte d'un vrai chiffre.",
          ],
        },
        ...CLOSING,
      ],
    },
  ],
};
