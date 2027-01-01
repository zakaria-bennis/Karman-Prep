// What an error report from a visitor's browser may say. The report is built again from a short list of things known to
// be safe, and everything else is left behind: a new field that Sentry starts to add is not sent either.
//
// Sent: the kind of error, the browser's own standard words for it, the places in our code it went through, the kind of
// page, the browser's name and version, and the build.
// Never sent: names, emails, answers, chat text, what was typed or pressed, an address's private part, ids of people.
// An error's words are free text and can quote any of these (`"Hi Ava" is not valid JSON`), so they pass only when they
// are one of the sentences below, which hold no more than the name of a thing in our code.
import type { ErrorEvent } from "@sentry/nextjs";

const WORD = "[\\w$.]{1,60}";
const SAFE_WORDS = [
  "Cannot (?:read|set) properties of (?:undefined|null)",
  `(?:undefined|null) is not an object(?: \\(evaluating '${WORD}'\\))?`,
  `${WORD}(?:\\(\\.\\.\\.\\))? is (?:not a function|not defined|not iterable|not a constructor|undefined|null)`,
  `Can't find variable: ${WORD}`,
  "Maximum call stack size exceeded\\.?",
  "Assignment to constant variable\\.?",
  "Invalid (?:time value|array length|Date)",
  // Karman's calculator (components/calculator/report-error.ts cleans its own, and names only these)
  "[A-Za-z]{1,40}: (?:invalid-argument|unsupported|destroyed)",
  "calculator-transfer-rejected",
].map((words) => new RegExp(`^${words}$`));
/** The key that was asked for can be a name or an answer. The place in the code says enough. */
const ASKED_FOR = / \((?:reading|setting) '[^]*'\)$/;
const REACT = /^Minified React error #(\d{1,4})/;
export const LEFT_OUT = "(words left out)";

/** An error's words if they are known to be safe, and otherwise a note that there were some. */
export function safeWords(words: string | undefined): string {
  const said = (words ?? "").trim().replace(ASKED_FOR, "");
  const react = REACT.exec(said);
  if (react) return `React error #${react[1]}`; // what follows the number can quote the page
  return SAFE_WORDS.some((safe) => safe.test(said)) ? said : LEFT_OUT;
}

/** The first part of every address with a page of its own. Anything else can be someone's code or name. */
export const AREAS: readonly string[] = [
  ...[
    "about",
    "admin",
    "auth",
    "billing",
    "call",
    "checkout",
    "coming-soon",
    "contact",
    "cookies",
    "dashboard",
  ],
  ...[
    "dev",
    "faq",
    "for-tutors",
    "free-practice-test",
    "guarantee",
    "join",
    "learn",
    "onboarding",
    "photo",
  ],
  ...[
    "portal",
    "pricing",
    "privacy",
    "private-tutoring",
    "program",
    "refunds",
    "research",
    "reserve",
  ],
  ...[
    "sat-scores-for-colleges",
    "school",
    "schools",
    "studio",
    "teach",
    "terms",
    "tutor",
    "tutors",
  ],
];

/** The kind of page: `/join/student/8f2c` is `/join/[…]`, and a class's page is `/school/classes/[…]`. */
export function safePage(path: string): string {
  const [first, ...rest] = path.split(/[?#]/)[0].split("/").filter(Boolean);
  if (!first) return "/";
  if (!AREAS.includes(first)) return "/[…]";
  const kept = [first];
  for (const part of rest) {
    const secret = kept.includes("join") || !/^[a-z]{1,24}(-[a-z]{1,24})*$/.test(part);
    kept.push(secret ? "[…]" : part);
    if (secret) break;
  }
  return `/${kept.join("/")}`;
}

const CODE = /\/_next\/static\/[\w./~-]+/;
/** A file of our own code, or "" for anything else: an add-on of the browser, the page itself. */
const ourFile = (file: string | undefined) => CODE.exec(file ?? "")?.[0] ?? "";
const NAME = /^[\w$.<>[\] ]{1,80}$/;
const KEPT_TAGS = ["feature", "calculator", "build", "questionId", "ruleId"];

/** The report to send, or null when none of it is our code. */
export function cleanEvent(
  event: ErrorEvent,
  page: { path: string; origin: string; browser: string; build: string }
): ErrorEvent | null {
  const values = (event.exception?.values ?? []).map((one) => ({
    type: NAME.test(one.type ?? "") ? one.type : "Error",
    value: safeWords(one.value),
    mechanism: { type: "karman", handled: one.mechanism?.handled ?? true },
    stacktrace: {
      frames: (one.stacktrace?.frames ?? []).flatMap((frame) => {
        const file = ourFile(frame.filename);
        if (!file) return [];
        const name = frame.function && NAME.test(frame.function) ? frame.function : "?";
        const { lineno, colno } = frame;
        return [{ filename: page.origin + file, function: name, lineno, colno, in_app: true }];
      }),
    },
  }));
  if (!values.some((one) => one.stacktrace.frames.length)) return null;
  const tags = Object.entries(event.tags ?? {}).filter(
    ([key, value]) => KEPT_TAGS.includes(key) && /^[\w.:-]{1,80}$/.test(String(value))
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
        return file ? [{ ...image, code_file: page.origin + file } as typeof image] : [];
      }),
    },
  };
}
