// Italy's page in Italian (italy.ts, line for line: same links, same last days, same numbers). Written by one
// reader, who went over it a second time against the English. A second reader then compared it line by line (2026-12-27). Nobody who
// speaks Italian has read it (docs/search/README.md). Universities' and degrees' names, SAT, ACT, TOL and OFA
// stay as a student meets them.
import type { CountryPage } from "./types";

const BOCCONI_SAT =
  "https://www.unibocconi.it/en/applying-bocconi/bachelor-and-law-programs/application-and-admissions/sat-and-act";
const BOCCONI_ROUNDS =
  "https://www.unibocconi.it/en/programs/bachelor-science/application-and-admission/timeline-and-selection";
const BOLOGNA_CLABE =
  "https://corsi.unibo.it/s/3394/p/en/enrolling-clabe/bando-clabe-clame-2025-2026-con-stampigliatura.pdf/@@download/file/Bando%20CLABE-CLAME%202026-2027con%20stampigliatura.pdf";
const BOLOGNA_CLEF =
  "https://corsi.unibo.it/s/3440/p/en/programme-enrollment-new-2/abstract-bando-etac-2025.pdf/@@download/file/Abstract%20bando%20ETAC_CLEF_2026%20EN.pdf";
const POLIMI =
  "https://www.polimi.it/en/prospective-students/how-to-apply/admission-to-laurea-programmes/engineering/you-have-an-alternative-test/sat";
const POLITO =
  "https://www.polito.it/en/education/applying-studying-graduating/admissions-and-enrolment/bachelor-s-degree-programmes/admission-test";
const LUISS =
  "https://www.luiss.it/en/orientation-and-admissions/admission-procedures/admission-for-bachelor%27s-degrees-and-the-single-cycle-law-degree/non-eu-schengen-students/admission-for-non-eu-schengen-students-certification";
const LUISS_AWARDS =
  "https://www.luiss.it/sites/default/files/2026-01/Bando%20SAT%20ACT%20IB%20ENG%2026%2027%2023%20gen%2026_signed.pdf";
const CATTOLICA =
  "https://international.unicatt.it/ucscinternational-admission-and-tuition-entry-requirements";

export const ITALY_IT: CountryPage = {
  title: "Punteggi SAT per Bocconi, Bologna e Luiss | Karman Prep",
  description:
    "Per chi studia in Italia: i minimi SAT di Bocconi, Luiss, Cattolica e Politecnico di Torino, la graduatoria SAT di Bologna e la data di test utile per ogni scadenza.",
  headline: "Preparazione al SAT in Italia",
  lede: "In Italia il SAT è un test d'ingresso anche per le università italiane. Guarda il minimo che ciascuna pubblica, che cosa fa con il tuo punteggio e quale data di test serve per la sua scadenza.",
  home: {
    label: "In Italia",
    how: "Ogni numero è un minimo che l'università pubblica sulla propria pagina: un punteggio più basso non viene considerato. È una soglia di accesso, non il punteggio con cui si entra. Non abbiamo trovato pagine in cui una di queste università pubblichi i punteggi degli studenti ammessi.",
    programs: [
      {
        at: "Politecnico di Torino",
        name: "Ingegneria: 700 in ciascuna sezione",
        least: 1400,
        note: "La regola è 700 in Reading and Writing e 700 in Math, in alternativa al TOLC-I o al CEnT-S. Quindi 1400 è il totale più basso che può soddisfarla, e un 1400 fatto di 750 e 650 non basta. Il Politecnico precisa che un punteggio SAT non garantisce l'ammissione. Vale per il 2027/2028, per Ingegneria e per le lauree professionalizzanti.",
        url: POLITO,
      },
      {
        at: "Luiss",
        name: "Con cittadinanza di un paese fuori dall'UE e dall'area Schengen",
        least: 1200,
        note: "Questa via è riservata ai cittadini di un paese fuori dall'Unione europea e dall'area Schengen. Il punteggio deve risalire a meno di 3 anni fa e deve arrivare alla Luiss direttamente dal College Board. Vale per il 2027/2028.",
        url: LUISS,
      },
      {
        at: "Cattolica",
        name: "Economics and Management: 560 in ciascuna sezione",
        least: 1120,
        note: "La regola è 560 in ciascuna sezione, quindi 1120 è il totale più basso che può soddisfarla. Le due sezioni devono venire dalla stessa data di test: la Cattolica non combina date diverse. Vale per la laurea triennale in Economics and Management.",
        url: CATTOLICA,
      },
      {
        at: "Bocconi",
        name: "Tutti i corsi di laurea triennale e Giurisprudenza",
        least: 1040,
        note: "La Bocconi non considera un totale sotto 1040, né una sezione sotto 520. Quindi 1040 è una soglia di accesso, non un obiettivo: sopra quella soglia il tuo punteggio viene confrontato con quello di tutti gli altri candidati, e il test pesa per il 55% nella decisione. La laurea in matematica e intelligenza artificiale chiede 600 in Math. Conta solo il punteggio della tua data di test migliore.",
        url: BOCCONI_SAT,
      },
    ],
  },
  use: {
    headline: "Che cosa fanno le università con il tuo punteggio",
    list: [
      {
        name: "Bocconi: il SAT al posto del suo test",
        rule: "Accetta il SAT o l'ACT al posto del test online Bocconi e li considera equivalenti, usando proprie tabelle di percentili. La sua pagina sul SAT indica un minimo, ma nessuna media e nessun punteggio dell'ultimo ammesso.",
        url: BOCCONI_SAT,
      },
      {
        name: "Bocconi: come decide",
        rule: "Per l'ingresso nel 2027-28 il test pesa per il 55% e i voti del terzultimo e del penultimo anno di scuola per il 45%. Lettere di presentazione e CV non vengono considerati.",
        now: {
          text: "La sessione invernale si chiude il 26 gennaio 2027 alle 15:00, ora italiana, prima del SAT di marzo. Entro quel momento basta aver indicato la Bocconi come destinataria del punteggio.",
          until: "2027-01-26",
        },
        url: BOCCONI_ROUNDS,
      },
      {
        name: "Università di Bologna: Business and Economics (CLABE, CLAME)",
        rule: "Questi due corsi di laurea in inglese usano il SAT come test d'ingresso e formano la graduatoria in base al totale SAT diviso per 10. Non è fissato alcun minimo, e con meno di 500 su 800 in Math vengono assegnati obblighi formativi aggiuntivi (OFA). Per il 2026/27 CLABE aveva 177 posti e CLAME 75. La prima selezione ha raccolto le domande dal 10 febbraio al 4 maggio e la seconda dal 5 maggio al 3 luglio. Quando abbiamo controllato, il bando per il 2027/28 non era ancora uscito.",
        url: BOLOGNA_CLABE,
      },
      {
        name: "Università di Bologna: Economics and Finance (CLEF), Turismo (ETAC)",
        rule: "La stessa regola: il totale SAT diviso per 10, contando il tuo totale più alto; a parità di punteggio prevale il candidato più giovane. Con meno di 500 su 800 in Math per CLEF, o meno di 400 per ETAC, vengono assegnati obblighi formativi aggiuntivi (OFA). Per il 2026/27 CLEF aveva 130 posti ed ETAC 120. Quando abbiamo controllato, il bando per il 2027/28 non era ancora uscito.",
        url: BOLOGNA_CLEF,
      },
      {
        name: "Politecnico di Milano: Ingegneria",
        rule: "Accetta il SAT al posto del suo test, il TOL, e lo converte in un punteggio su 100, la scala del TOL, con uno strumento sul suo sito. Su quella scala, sotto 30 non ci si può immatricolare e da 30 si entra nelle graduatorie. Sono punti TOL, non punti SAT. Puoi sostenere il SAT tutte le volte che vuoi, e conta il miglior punteggio convertito.",
        now: {
          text: "Per chi è all'ultimo anno, per l'ingresso nel 2027/2028, il test va sostenuto e il punteggio registrato prima di mezzogiorno del 3 giugno 2027.",
          until: "2027-06-03",
        },
        url: POLIMI,
      },
      {
        name: "Luiss: cittadini di paesi fuori dall'UE e dall'area Schengen",
        rule: "Chiede 1200 su 1600, oppure 25 all'ACT o 36 all'IB. La retta per il 2027/2028 è di 15.000 € all'anno, e i risultati arrivano entro fine aprile.",
        now: {
          text: "La Luiss deve avere sia la tua domanda sia il tuo punteggio dal College Board entro il 10 febbraio 2027, quindi il SAT di marzo arriva troppo tardi.",
          until: "2027-02-10",
        },
        url: LUISS,
      },
      {
        name: "Cattolica: Economics and Management",
        rule: "Chiede un punteggio SAT o ACT a chi ha un diploma americano o canadese, o non ha studiato matematica negli ultimi due anni di scuola, a meno che non sostenga il test di ammissione della Cattolica. Chi sostiene quel test non può poi far valutare il punteggio SAT.",
        url: CATTOLICA,
      },
    ],
    ask: "Quando abbiamo controllato, le regole per il 2027/28 stavano ancora uscendo. Prima di iscriverti a un test, leggi il bando dell'università.",
  },
  money: [
    {
      name: "Borse di studio Luiss in base alla graduatoria SAT",
      rule: "Per cittadini italiani, dell'UE o di un paese Schengen ammessi con un risultato SAT, ACT o IB. Il bando per il 2026/27 assegnava 16 borse in ordine di punteggio SAT o ACT e 2 in base all'IB, senza un punteggio minimo. Ciascuna riduce del 50% la seconda e la terza rata della retta annuale. Le domande per quel bando sono state raccolte dal 27 gennaio al 25 marzo. Quando abbiamo controllato, il bando per il 2027/28 non era ancora uscito.",
      url: LUISS_AWARDS,
    },
  ],
  school: {
    headline: "Inviare il punteggio: codici e regole",
    items: [
      [
        "Bocconi",
        "Codice 7206. I punteggi ottenuti prima del 2022 non valgono. Se hai sostenuto il SAT più volte, conta il tuo totale più alto in un'unica data, mai sezioni di date diverse.",
      ],
      [
        "Università di Bologna",
        "Codice 6993. Per il 2026/27 valevano i test sostenuti dal 1º febbraio 2024, e il punteggio ufficiale doveva arrivare a Bologna entro l'ultimo giorno di ciascuna selezione.",
      ],
      [
        "Politecnico di Milano",
        "Codice 7364. Indicalo quando ti iscrivi al SAT, oppure invia in seguito il tuo score report a quel codice.",
      ],
      [
        "Luiss",
        "Il punteggio deve arrivare alla Luiss direttamente dal College Board, da un test sostenuto negli ultimi 3 anni.",
      ],
      [
        "Cattolica",
        "Carica i punteggi completi di ogni data in cui hai sostenuto il test. Almeno un test completo deve raggiungere il minimo in entrambe le sezioni.",
      ],
    ],
  },
  taking: {
    headline: "Fare il SAT in Italia",
    clash: {
      "2027-03-06":
        "Nessun esame scolastico in quei giorni. Viene dopo la sessione invernale della Bocconi e dopo la scadenza della Luiss per i cittadini di paesi fuori dall'UE.",
      "2027-05-01":
        "Nessun esame scolastico in quei giorni. Come marzo, rientra nella finestra del Politecnico di Milano per chi è all'ultimo anno, che si chiude il 3 giugno.",
      "2027-06-05":
        "Undici giorni prima della prima prova scritta della Maturità, prevista per il 16 giugno. Viene dopo la scadenza del 3 giugno del Politecnico di Milano per chi è all'ultimo anno.",
    },
    best: {
      text: "Al quarto anno, scegli il 1º maggio o il 5 giugno e tieni il test di agosto, previsto per il 28 agosto, come secondo tentativo: nel 2026 la sessione anticipata della Bocconi era a settembre. Al quinto anno, il 6 marzo e il 1º maggio sono le date ancora utili per il Politecnico di Milano, e per le selezioni di Bologna se mantiene il calendario del 2026.",
      until: "2027-05-01",
    },
    centers:
      "Il College Board indicava 21 sedi d'esame in Italia per marzo 2027 e 22 per giugno. L'elenco di maggio era più corto quando l'abbiamo letto il 29 novembre: 14 sedi, e nessuna a Bologna, a Verona o nella città di Torino. Il 27 dicembre nessuna delle 5 sedi di Milano per marzo mostrava un posto libero: lì conviene iscriversi presto. A sud di Roma, l'elenco di marzo aveva 1 sede a Napoli e 1 a Salerno, e nessun elenco ne aveva in Sicilia o in Sardegna.",
    cities: [
      "Milano",
      "Roma",
      "Firenze",
      "Torino e Chieri",
      "Bologna (marzo e giugno)",
      "Padova",
      "Verona (marzo e giugno)",
      "Trieste (marzo e giugno)",
      "Viterbo",
      "Napoli (marzo)",
      "Salerno (marzo e giugno)",
      "Genova (maggio)",
    ],
    pay: "La tariffa è fissata in dollari statunitensi, quindi è la tua banca a stabilire a quanto corrisponde in euro. Nessuna sede in Italia è nell'elenco del College Board delle sedi che applicano un supplemento di 24\u00a0$.",
    id: "Porta un documento con foto non scaduto: la carta d'identità, il passaporto o il tesserino della scuola che frequenti ora. Deve essere l'originale, non una fotocopia né una foto sul telefono, e il nome deve corrispondere esattamente a quello del tuo admission ticket, il biglietto di ammissione al test. Se vai a fare il test in un altro paese, porta il passaporto.",
  },
  questions: [
    [
      "Basta 1040 per la Bocconi?",
      "Basta per essere presi in considerazione, e niente di più. La Bocconi non considera un totale sotto 1040 né una sezione sotto 520. Sopra quella soglia ti confronta con tutti gli altri candidati: il test vale il 55% della decisione e i voti di scuola il 45%. Le sue pagine non indicano una media, quindi punta ben oltre la soglia.",
    ],
    [
      "Posso usare lo stesso punteggio in Italia e negli Stati Uniti?",
      "Sì. Il test è lo stesso e il punteggio è lo stesso. Lo invii a ogni università con il codice College Board di quell'università, e ciascuna lo legge con la propria regola: un minimo alla Bocconi e alla Luiss, una graduatoria a Bologna, un punteggio convertito al Politecnico di Milano.",
    ],
    [
      "Quale punteggio SAT chiede il Politecnico di Milano?",
      "Non ne indica uno in punti SAT. Trasforma il tuo SAT in un punteggio su 100, la scala del suo test, e le sue soglie di 30 e 75 sono su quella scala. La conversione la fa uno strumento sul suo sito, che non siamo riusciti a leggere: per questo non pubblichiamo un numero SAT per quelle soglie.",
    ],
    [
      "Devo portare il mio computer?",
      "Sì: un portatile Windows o Mac, oppure un iPad, con l'app Bluebook installata. Servono Windows 11 (24H2), macOS 15 o iPadOS 18, o versioni successive. Un telefono o un Chromebook personale non vanno bene. Se non hai un dispositivo, puoi chiedere al College Board di prestartene uno: iscriviti, poi fai la richiesta almeno 30 giorni prima del test. Un adulto che non sia della tua famiglia deve confermare la richiesta, e l'approvazione non è certa.",
    ],
  ],
  help: {
    text: "EducationUSA consiglia gli studenti che vogliono studiare negli Stati Uniti. In Italia il suo centro è presso la Commissione Fulbright Italia-Stati Uniti a Roma, e ce n'è un secondo al Consolato degli Stati Uniti a Napoli.",
    link: ["EducationUSA a Roma", "https://educationusa.state.gov/node/522"],
  },
  checked: "Verificato il 27 dicembre 2026.",
};
