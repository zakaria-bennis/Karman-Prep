// What an error report from a visitor's browser may say. The report is built again, and every word in it comes from a list
// in this file or is a file this page really loaded. Nothing is let through because it looks harmless: a name, a phone
// number or an answer can look like anything (a blind tester got "Maya Johnson" through as the name of an error, of a
// function, of a file and of a page).
//
// Sent: the kind of error, the browser's own standard sentence for it, the places in our code it went through (file, line
// and column), the kind of page, the browser's name and version, and the build.
// Never sent: names, emails, answers, chat text, what was typed or pressed, an address's private part, ids of people.
import type { ErrorEvent } from "@sentry/nextjs";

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
const kindOf = (name: string | undefined) =>
  name && (KINDS.has(name) || name === NO_ERROR) ? name : "Error";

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
export function safeWords(words: string | undefined): string {
  const said = (words ?? "").trim();
  const known = SENTENCES.find(([sentence]) => sentence.test(said));
  return known ? said.replace(known[0], known[1]) : LEFT_OUT;
}

/** Every fixed part of an address on the site. Anything else can be someone's code, id or name. */
export const PARTS: ReadonlySet<string> = new Set(
  `
  about account admin affiliates ai analytics applications archive auth bank billing board call
  chart-review checkout claims class classes cohorts coming-soon contact cookies crm curriculum
  daily-ten dashboard diagnostic emails exam faq first-test for-tutors free-practice-test generated
  geometry-review guarantee homework import inspect jobs join leads learn messages moderation money
  onboarding overview parent pay pdf-pipeline people photo plans practice preview pricing privacy
  private private-tutoring program questionnaire questions rapid refunds rejected remixes report
  reports research reserve revenue review sat-scores-for-colleges scholarship school schools
  score-reports seat set settings sign-in sign-up sso-callback start strategy student student-view
  students studio teach teachers terms test tests tutor tutors users welcome workshops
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

const CODE = /\/_next\/static\/[\w./~-]+/;
/** The path of a file of our own code in an address, or "" for anything else: an add-on of the browser, the page. */
export const codePath = (address: string | undefined) => CODE.exec(address ?? "")?.[0] ?? "";
/** A line or a column. A telephone number is longer. */
const place = (n: number | undefined) => (n && n > 0 && n < 10_000_000 ? n : undefined);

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

/** The report to send, or null when none of it is our code. */
export function cleanEvent(event: ErrorEvent, page: PageFacts): ErrorEvent | null {
  const ourFile = (address: string | undefined) => {
    const path = codePath(address);
    return page.files.has(path) ? page.origin + path : "";
  };
  const values = (event.exception?.values ?? []).map((one) => ({
    type: kindOf(one.type),
    value: safeWords(one.value),
    mechanism: { type: "karman", handled: one.mechanism?.handled ?? true },
    stacktrace: {
      frames: (one.stacktrace?.frames ?? []).flatMap((frame) => {
        const filename = ourFile(frame.filename);
        const [lineno, colno] = [place(frame.lineno), place(frame.colno)];
        return filename && lineno ? [{ filename, function: "?", lineno, colno, in_app: true }] : [];
      }),
    },
  }));
  if (!values.some((one) => one.stacktrace.frames.length)) return null;
  const tags = Object.entries(event.tags ?? {}).filter(([key, value]) =>
    LABELS[key]?.test(String(value))
  );
  const where = safePage(page.path);
  return {
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: "javascript",
    level: "error",
    release: event.release,
    environment: event.environment,
    sdk: event.sdk,
    transaction: where,
    exception: { values },
    tags: { ...Object.fromEntries(tags), site_build: page.build },
    request: { url: page.origin + where, headers: { "User-Agent": page.browser } },
    // how Sentry finds the readable code for a file
    debug_meta: {
      images: (event.debug_meta?.images ?? []).flatMap((image) => {
        const file = "code_file" in image ? ourFile(image.code_file) : "";
        return file ? [{ ...image, code_file: file } as typeof image] : [];
      }),
    },
  };
}
