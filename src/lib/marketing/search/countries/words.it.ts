// words.ts in Italian, name for name: the words Italy's page shares with every other country's. Nobody who
// speaks Italian has read them (docs/search/README.md).
import { nextGoal, pointsTo, reachOf, whoIs } from "../programs";
import { FEE_ABROAD, FEES_ABROAD } from "../sat-tests";
import type { CountryWords } from "./words";

/** "9.500 $": Italian puts a point between thousands and the sign after the number. */
const dollars = (n: number) => `${n.toLocaleString("it-IT", { useGrouping: "always" })}\u00a0$`;

export const IT: CountryWords = {
  yours: "Il tuo punteggio SAT",
  wrong: "I punteggi del SAT vanno da 400 a 1600.",
  noScore: "Non ho ancora un punteggio",
  plan: "Crea il tuo piano di studio",
  portal: "Vai al mio portale",
  planFor: (goal) =>
    goal ? `Crea un piano di studio per arrivare a ${goal}` : "Crea il tuo piano di studio",
  test: "Fai il test di prova gratuito",
  colleges: "Guarda il punteggio medio di 168 università americane",

  study: "Che cosa vuoi studiare?",
  fields: {
    computing: "Informatica",
    engineering: "Ingegneria",
    business: "Economia e management",
    science: "Scienze",
    nursing: "Infermieristica e farmacia",
    aid: "Aiuto economico completo",
  },
  comma: ", ",
  lands: { lebanon: "Libano", italy: "Italia", saudi: "Arabia Saudita", hongkong: "Hong Kong" },
  programNames: {
    "Information Sciences": "Scienze dell'informazione",
    "Computer Science": "Informatica",
    "Computing and Information": "Informatica e informazione",
    "Computing and Data Science": "Informatica e data science",
    "SAT admission": "Ammissione con il SAT",
    "Grainger Engineering": "Ingegneria (Grainger)",
    Engineering: "Ingegneria",
    "Science and Engineering": "Scienze e ingegneria",
    "Swanson Engineering": "Ingegneria (Swanson)",
    "Gies Business": "Economia e management (Gies)",
    Business: "Economia e management",
    "Carlson Business": "Economia e management (Carlson)",
    "Farmer Business": "Economia e management (Farmer)",
    "Daniels Business": "Economia e management (Daniels)",
    "Economics and business": "Economia e management",
    "Liberal Arts and Sciences": "Lettere e scienze",
    "Biological Sciences": "Scienze biologiche",
    "Environmental and Biological Sciences": "Scienze ambientali e biologiche",
    Science: "Scienze",
    Biology: "Biologia",
    Pharmacy: "Farmacia",
    Nursing: "Infermieristica",
    "Every major": "Tutti i corsi di laurea",
  },
  number: (p) =>
    p.range
      ? `${p.range[0]}–${p.range[1]}`
      : p.least
        ? `${p.least} o più`
        : p.cut
          ? `ultimo ammesso ${p.cut}`
          : `media ${p.average}`,
  also: {
    aub: "È il minimo per l'ammissione anticipata, per merito: la domanda va presentata entro il 31 ottobre, con il SAT di ottobre al più tardi. Per l'ammissione ordinaria non è pubblicato alcun minimo. Con un diploma di tipo americano si fa invece domanda per il primo anno da freshman, dove il minimo per l'ammissione anticipata è 1100. L'università conta il tuo punteggio migliore in ciascuna sezione, anche da date diverse.",
    bocconi:
      "Servono almeno 520 in ciascuna sezione, nella stessa data. La laurea in matematica e intelligenza artificiale chiede 600 in Math.",
    kfupm:
      "Il 1350 deve venire da un'unica data di test. Bisogna anche superare il test di matematica dell'università, e 1350 non assicura un posto.",
    ap3: "Vale per chi fa domanda con gli esami AP: questo punteggio, più tre AP con voto 5. L'università lo definisce un limite inferiore atteso.",
  },
  alsoNow: {
    kfupm: {
      text: "Le domande per il 2027 sono aperte solo dal 1º all'11 febbraio, quindi il punteggio ti serve prima del SAT di marzo.",
      until: "2027-02-11",
    },
  },
  readAt: (at) => `Leggilo sulla pagina di ${at}`,
  aim: (p, score) => {
    const goal = nextGoal(p, score);
    const who = whoIs(p, IT.programNames[p.name] ?? p.name, IT.comma);
    if (score < reachOf(p)) {
      const gap = pointsTo(reachOf(p), score);
      return p.range
        ? `${who}: mancano ${gap} punti all'inizio della sua fascia.`
        : `${who}: mancano ${gap} punti.`;
    }
    if (goal) return `${who}: sei nella fascia. Con altri ${goal - score} punti arrivi in cima.`;
    return p.range
      ? `${who}: sei sopra la fascia.`
      : `${who}: il tuo totale raggiunge ${reachOf(p)}.`;
  },
  reached: (n, all, gap) =>
    n
      ? `Il tuo punteggio ne raggiunge ${n} su ${all}. ${gap ? `Il prossimo è a ${gap} punti. ` : ""}Toccane uno per farne il tuo obiettivo.`
      : `Il più vicino è a ${gap} punti. Toccane uno per farne il tuo obiettivo.`,
  how: "Ogni barra rappresenta la metà centrale degli studenti ammessi a un corso: un quarto aveva un punteggio più basso e un quarto più alto. Le università contano solo chi ha inviato un punteggio. Una barra senza fine parte da un minimo pubblicato dall'università. Toccala per vedere a che cosa si applica.",
  howAid:
    "Questi college dichiarano di coprire per intero il bisogno economico di ogni studente che ammettono, da qualsiasi paese. Ogni barra rappresenta la metà centrale degli studenti che hanno inviato un punteggio. Ogni college calcola da sé il tuo bisogno e ha la sua scadenza. Brown aiuta solo chi chiede l'aiuto nel momento in cui fa domanda.",

  worth: "Quanto vale il tuo punteggio",
  worthText:
    "Queste due università americane pubblicano quanto vale un punteggio SAT, in borse di studio, per uno studente internazionale. Vieni preso in considerazione quando fai domanda di ammissione, senza altri moduli.",
  year: (n) => (n ? `${dollars(n)} all'anno` : "Non ancora"),
  yearShort: dollars,
  step: (gap, n) => `Altri ${gap} punti: ${dollars(n)} all'anno`,
  topped: "Il massimo della tabella",
  base: "Solo con i voti",
  tier: (from) => `${from}+`,
  awardColumns: ["SAT", "All'anno"],
  mississippi:
    "Per una media da 3,5 a 3,74 sulla scala americana, nel 2026-27, per un massimo di quattro anni. Con questi voti ricevi 9.500\u00a0$ anche senza punteggio, e ti viene dato l'importo più alto dei due. Da 3,75 in su, i soli voti valgono 12.000\u00a0$ o più.",
  alabama:
    "Per una media di 3,5 o più sulla scala americana, con il punteggio di un'unica data di test. Il punteggio ufficiale deve essere inviato dal College Board. Sono gli importi per l'autunno 2027. La scadenza prioritaria era il 4 dicembre 2026: dopo, dipende dai fondi rimasti.",
  money: "Altri aiuti da conoscere",

  where: "Sedi d'esame",
  cost: "Costi e pagamento",
  costText: `Qui il SAT costa ${FEE_ABROAD}\u00a0$: ${FEES_ABROAD.register}\u00a0$ di iscrizione e ${FEES_ABROAD.abroad}\u00a0$ per chi fa il test fuori dagli Stati Uniti. Iscriversi in ritardo costa ${FEES_ABROAD.late}\u00a0$ in più. Sono le tariffe che il College Board indica fino a giugno 2027.`,
  id: "Che cosa portare",
  testDay: "SAT",
  registerBy: (city) => `Iscrizione entro (ora di ${city})`,
  clash: "Che cosa c'è in quei giorni",
  noCenter: "Nessuna sede in elenco",
  late: (when) => `In ritardo, ${FEES_ABROAD.late}\u00a0$ in più: ${when}`,
  closed: "Iscrizioni chiuse",
  questions: "Domande",
  start: {
    headline: "Scopri il tuo punteggio di partenza",
    text: "Fai gratis un test di prova completo, online e in inglese come il SAT. Vedrai il tuo punteggio su 1600 e le abilità che ti costano più punti.",
  },
  checked: "Verificato il 24 dicembre 2026.",
  find: "Cerca una sede d'esame",
};
