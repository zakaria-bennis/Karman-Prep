// What a page's first load may bring. A screen's buttons are dead until every script it imports has arrived, so
// what is not on the first screen loads on its own afterwards (_portal/lazyTabs.tsx). On 2026-12-26 the student
// portal brought the math typesetter, every lesson figure, the pricing page's words and Zod to each page: 626 KB,
// and 9.7 s before the first tap was answered on a slow phone. Without them: 454 KB and 7.5 s.
//
// This follows the static imports from a page's client entry; import() and "use server" files stop it.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";

const SRC = resolve(process.cwd(), "src");
const ENDINGS = [".tsx", ".ts", ".mjs", ".js", "/index.ts", "/index.tsx", ""];

/** The file or package an import names. */
function target(from: string, name: string): string | null {
  const base = name.startsWith("@/")
    ? join(SRC, name.slice(2))
    : name.startsWith(".")
      ? resolve(dirname(from), name)
      : null;
  if (!base) return name;
  const end = ENDINGS.find((e) => existsSync(base + e) && statSync(base + e).isFile());
  return end === undefined ? null : base + end;
}

const typesOnly = (s: ts.ImportDeclaration) => {
  const clause = s.importClause;
  if (!clause) return false;
  if (clause.isTypeOnly) return true;
  const names = clause.namedBindings;
  if (clause.name || !names || !ts.isNamedImports(names) || !names.elements.length) return false;
  return names.elements.every((e) => e.isTypeOnly);
};

function imports(file: string): string[] {
  const text = readFileSync(file, "utf8");
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
  const first = source.statements[0];
  if (
    first &&
    ts.isExpressionStatement(first) &&
    ts.isStringLiteral(first.expression) &&
    first.expression.text === "use server"
  )
    return [];
  return source.statements.flatMap((s) => {
    if (ts.isImportDeclaration(s) && !typesOnly(s))
      return [(s.moduleSpecifier as ts.StringLiteral).text];
    if (ts.isExportDeclaration(s) && s.moduleSpecifier && !s.isTypeOnly)
      return [(s.moduleSpecifier as ts.StringLiteral).text];
    return [];
  });
}

/** Everything `entry` brings with it, each with the file that first asked for it. */
function brought(entry: string): Map<string, string | null> {
  const start = join(SRC, entry);
  const seen = new Map<string, string | null>([[start, null]]);
  const queue = [start];
  for (let file = queue.shift(); file; file = queue.shift()) {
    if (!/\.(tsx?|mjs|js)$/.test(file) || !file.startsWith(SRC)) continue;
    for (const name of imports(file)) {
      const found = target(file, name);
      if (!found || seen.has(found)) continue;
      seen.set(found, file);
      queue.push(found);
    }
  }
  return seen;
}

function chain(seen: Map<string, string | null>, to: string) {
  const out: string[] = [];
  for (let x: string | null | undefined = to; x; x = seen.get(x))
    out.unshift(x.replace(`${SRC}/`, ""));
  return out.join(" > ");
}

const LATER = [
  /^katex/,
  /^zod/,
  /^three/,
  /^thinking-orbs/,
  /\/lesson\/figures\//,
  /\/marketing\/site-copy\./,
  /\/components\/site\/deal\//,
];

/* Importing "@stripe/stripe-js" fetches Stripe's script at once, on whatever page carries the file. It was on every
   page of the student portal, and on a computer with no graphics card it held each of them for 5 to 11 seconds
   (Page trace on 33abd700, 2026-12-28). "@stripe/stripe-js/pure" fetches it when a payment is opened. */
it("no file fetches Stripe's script just by being loaded", () => {
  const files = (readdirSync(SRC, { recursive: true }) as string[])
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
    .map((f) => join(SRC, f));
  expect(files.length).toBeGreaterThan(1000);
  // only the few files that name the package are taken apart: reading all of them ran out of time on GitHub
  const naming = files.filter((f) => readFileSync(f, "utf8").includes("@stripe/stripe-js"));
  const from = (name: string) => naming.filter((f) => imports(f).includes(name));
  expect(from("@stripe/stripe-js").map((f) => f.replace(SRC, ""))).toEqual([]);
  // and the payments still have their one way in
  expect(from("@stripe/stripe-js/pure").map((f) => f.replace(SRC, ""))).toEqual([
    "/lib/checkout/stripe-script.ts",
  ]);
});

/* Clerk around every page put its code (57 KB as it travels, a fifth of a marketing page's) and its own two scripts
   on the marketing pages for visitors who are not signed in. It is loaded where it is needed now
   (components/auth/ClerkWhere.tsx, which reaches it only through import()). */
it("a marketing page's frame brings nothing of Clerk", () => {
  for (const entry of ["app/layout.tsx", "components/site/SitePage.tsx"]) {
    const seen = brought(entry);
    expect([...seen.keys()].some((f) => f.endsWith("lib/auth/who.ts"))).toBe(true);
    const clerk = [...seen.keys()].filter((f) => /^@clerk\//.test(f)).map((f) => chain(seen, f));
    // the root layout reads Clerk's look on the server and hands it down as plain values: no code travels
    const code = clerk.filter(
      (path) => !path.startsWith("app/layout.tsx > lib/clerkAppearance.ts > ")
    );
    expect(code).toEqual([]);
  }
});

it("the student portal opens without the code of what is not on its first screen", () => {
  const seen = brought("app/dashboard/student/_portal/Shell.tsx");
  // the walk itself works: the portal's own page is in it
  expect([...seen.keys()].some((f) => f.endsWith("_portal/Library.tsx"))).toBe(true);
  const early = [...seen.keys()].filter((f) => LATER.some((rule) => rule.test(f)));
  expect(early.map((f) => chain(seen, f))).toEqual([]);
});

/* The tutor portal brought the session screen with the quiz's own pieces and the math typesetter, GSAP and Zod to Today:
   the most code of all the portals (measured 2026-12-31). They come once it is quiet (tutor/_portal/preload.ts). */
it("the tutor portal opens without the session screen, its motion or the math typesetter", () => {
  const seen = brought("app/tutor/_portal/Shell.tsx");
  expect([...seen.keys()].some((f) => f.endsWith("tutor/_portal/SessionMode.tsx"))).toBe(true);
  const later = [
    ...LATER,
    /\/SessionTeach\./,
    /\/learn\/quiz-shell\//,
    /\/calculator\/CalculatorScope\./,
    /\/_portal\/(homework|schedule)Motion\./,
  ];
  const early = [...seen.keys()].filter((f) => later.some((rule) => rule.test(f)));
  expect(early.map((f) => chain(seen, f))).toEqual([]);
});

/* Every word of the website (35 KB), its whole error page and Zod came with pages that show none of them:
   45 to 65 KB more on each, and a tap on a slow phone was answered up to 1.8 s later (measured 2026-12-31). The
   few words a page's own code says are in lib/marketing/site-words.ts. */
it("the website's own code brings none of the site's words, nor what opens later", () => {
  for (const entry of [
    "components/site/ShellBehaviour.tsx",
    "components/site/SiteValley.tsx",
    "components/site/parts.tsx",
    "components/site/home/WayArt.tsx",
    "components/site/audience/SchoolCallForm.tsx",
    "components/site/teach/ApplyForm.tsx",
    "app/(site)/error.tsx",
    "components/site/reserve/PayStage.tsx",
    "components/site/company/Gallery.tsx",
    "app/onboarding/OnboardingClient.tsx",
  ]) {
    const seen = brought(entry);
    expect(seen.size).toBeGreaterThan(1);
    const early = [...seen.keys()].filter((f) =>
      [/\/marketing\/site-copy\.ts/, /^zod/, /^three/, /FailedPage/].some((rule) => rule.test(f))
    );
    expect(early.map((f) => chain(seen, f))).toEqual([]);
  }
});
