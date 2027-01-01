// What an error report from a visitor's browser may say. The report is built here from nothing, and every word in it
// comes from a list in this file or is a file this page really loaded. Nothing is let through because it looks harmless:
// a name, a phone number or an answer can look like anything (a blind tester got "Maya Johnson" through as the name of
// an error, of a function, of a file and of a page).
//
// Sent: the kind of error, the browser's own standard sentence for it, the places in our code it went through (file, line
// and column), the kind of page, the browser's name and version, and the build.
// Never sent: names, emails, answers, chat text, what was typed or pressed, an address's private part, ids of people.

/** What the name of an error may be: the browser's own, and ours. Anything else is "Error". */
const KINDS = new Set(
  `Error TypeError RangeError ReferenceError SyntaxError URIError EvalError AggregateError InternalError
  AbortError ConstraintError DataCloneError DataError EncodingError HierarchyRequestError InvalidAccessError
  InvalidCharacterError InvalidStateError NetworkError NotAllowedError NotFoundError NotReadableError NotSupportedError
  OperationError QuotaExceededError SecurityError TimeoutError UnknownError VersionError WrongDocumentError
  ChunkLoadError ZodError KarmanCalculatorError`.split(/\s+/)
);
/** The kind given to something thrown that is no error: a sentence, an object. */
export const NO_ERROR = "ThrownValue";
const kindOf = (name: unknown) =>
  typeof name === "string" && (KINDS.has(name) || name === NO_ERROR) ? name : "Error";

/** The browsers' own sentences, and the same without the name in them: a name in code can be a person's too, and the
 *  place in the code says which it was. */
const SENTENCES: readonly [RegExp, string][] = [
  [
    /^Cannot (read|set) properties of (undefined|null)( \((reading|setting) '[^]*'\))?$/,
    "Cannot $1 properties of $2",
  ],
  [/^(undefined|null) is not an object( \(evaluating '[^]*'\))?$/, "$1 is not an object"],
  [
    /^\S{1,200} is (not a function|not defined|not iterable|not a constructor|undefined|null)$/,
    "… is $1",
  ],
  [/^Can't find variable: \S{1,200}$/, "Can't find variable: …"],
  [/^Maximum call stack size exceeded\.?$/, "Maximum call stack size exceeded"],
  [/^Assignment to constant variable\.?$/, "Assignment to constant variable"],
  [/^Invalid (time value|array length|Date)$/, "Invalid $1"],
  // what follows the number can quote the page
  [/^Minified React error #(\d{1,3});[^]*$/, "React error #$1"],
  // Karman's calculator (components/calculator/report-error.ts)
  [/^\w{1,64}: (invalid-argument|unsupported|destroyed)$/, "calculator: $1"],
  [/^calculator-transfer-rejected$/, "calculator-transfer-rejected"],
];
export const LEFT_OUT = "(words left out)";

/** The standard sentence an error's words are, and otherwise a note that there were some. */
export function safeWords(words: unknown): string {
  // an error can be given anything as its words
  if (typeof words !== "string") return LEFT_OUT;
  const said = words.trim();
  const known = SENTENCES.find(([sentence]) => sentence.test(said));
  return known ? said.replace(known[0], known[1]) : LEFT_OUT;
}

/** Every fixed part of an address on the site. Anything else can be someone's code, id or name. */
export const PARTS: ReadonlySet<string> = new Set(
  `
  about account admin affiliates ai analytics applications archive auth bank billing board call
  chart-review checkout claims class classes cohorts coming-soon contact cookies crm curriculum
  daily-ten dashboard diagnostic emails exam faq first-test for-tutors free-practice-test generated
  geometry-review guarantee homework import inspect jobs join leads learn messages moderation money no-school
  onboarding overview parent pay pdf-pipeline people photo plans practice preview pricing privacy
  private private-tutoring program questionnaire questions rapid refunds rejected remixes report
  reports research reserve revenue review sat-scores-for-colleges scholarship school schools
  score-reports seat set settings sign-in sign-up sso-callback start strategy student student-view
  students studio teach teachers terms test tests tutor tutors users welcome who workshops
`
    .trim()
    .split(/\s+/)
);

/** The kind of page: `/join/student/8f2c` is `/join/[…]`, and a class's page is `/school/classes/[…]`. */
export function safePage(path: string): string {
  const parts = path.split(/[?#]/)[0].split("/").filter(Boolean);
  const join = parts.indexOf("join");
  const secret = parts.findIndex((part, i) => !PARTS.has(part) || (join > -1 && i > join));
  return `/${(secret < 0 ? parts : [...parts.slice(0, secret), "[…]"]).join("/")}`;
}

const CHUNK = /^\/_next\/static\/chunks\/(turbopack-)?(worker-)?[a-z0-9_~.-]{11,18}\.js$/;
/** The path of a file of our own code, or "" for any other address: an add-on of the browser, the page itself. */
export function codePath(address: unknown, origin: string): string {
  if (typeof address !== "string" || !address.startsWith(`${origin}/`)) return "";
  const path = address.slice(origin.length).split(/[?#]/)[0];
  return CHUNK.test(path) ? path : "";
}
/** Our longest file has under 1,000 lines, and our longest line under 800,000 letters. A telephone number is no place. */
const upTo = (most: number, n: unknown) =>
  typeof n === "number" && Number.isInteger(n) && n > 0 && n <= most ? n : undefined;

/** The stack without the error's words, which stand in front of it in some browsers and can look like places. */
export function placesOnly(stack: unknown, words: unknown): string {
  if (typeof stack !== "string") return "";
  if (typeof words !== "string" || !words) return stack;
  const at = stack.indexOf(words);
  const inFront = at > 0 && /^[^\n]*: $/.test(stack.slice(0, at));
  return inFront ? `Error${stack.slice(at + words.length)}` : stack;
}

/** Labels the quiz and the calculator give, and how each may look. */
const LABELS: Record<string, RegExp> = {
  feature: /^quiz\.(record_response|complete)$/,
  calculator: /^quiz$/,
  questionId: /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/,
  ruleId: /^TR-\d{1,3}$/,
};

export interface PageFacts {
  path: string;
  origin: string;
  browser: string;
  build: string;
  /** The code files this page loaded, as paths (`/_next/static/…`). An error's own text can name files that are not. */
  files: ReadonlySet<string>;
}

interface Place {
  filename?: string;
  lineno?: number;
  colno?: number;
}
/** What is known of a fault. None of it is trusted. */
export interface Fault {
  name: unknown;
  words: unknown;
  /** In the order Sentry wants: the last one is where it broke. */
  places: readonly Place[];
  labels?: Record<string, unknown>;
  /** How Sentry finds the readable code for a file. */
  maps?: readonly object[];
}

const MAP_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The report to send, or null when none of it is our code. */
export function reportOf(fault: Fault, page: PageFacts) {
  const ourFile = (address: unknown) => {
    const path = codePath(address, page.origin);
    return page.files.has(path) ? page.origin + path : "";
  };
  const frames = fault.places.flatMap((one) => {
    const filename = ourFile(one.filename);
    const [lineno, colno] = [upTo(5000, one.lineno), upTo(1_500_000, one.colno)];
    return filename && lineno && colno
      ? [{ filename, function: "?", lineno, colno, in_app: true }]
      : [];
  });
  if (!frames.length) return null;
  const where = safePage(page.path);
  const labels = Object.entries(fault.labels ?? {}).filter(
    ([key, value]) => typeof value === "string" && LABELS[key]?.test(value)
  );
  const images = (fault.maps ?? []).flatMap((map) => {
    const { code_file, debug_id } = map as Record<string, unknown>;
    const file = ourFile(code_file);
    return file && typeof debug_id === "string" && MAP_ID.test(debug_id)
      ? [{ type: "sourcemap", code_file: file, debug_id }]
      : [];
  });
  return {
    platform: "javascript",
    level: "error",
    environment: "production",
    // "never": Sentry is told not to keep the visitor's internet address
    sdk: { name: "karman.browser", version: "1", settings: { infer_ip: "never" } },
    transaction: where,
    exception: {
      values: [
        {
          type: kindOf(fault.name),
          value: safeWords(fault.words),
          mechanism: { type: "karman", handled: false },
          stacktrace: { frames },
        },
      ],
    },
    tags: { ...Object.fromEntries(labels), site_build: page.build },
    request: { url: page.origin + where, headers: { "User-Agent": page.browser } },
    debug_meta: { images },
  };
}
