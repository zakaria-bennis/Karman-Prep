// Shows that an error in a visitor's browser arrives in the error list, and what it says there, without the real list:
// a stand-in on this computer takes Sentry's place. Build and start a copy that reports to it, then run this:
//
//   export NEXT_PUBLIC_SENTRY_DSN=http://abc123@127.0.0.1:4999/1
//   npx next build && npx next start -p 3103
//   node scripts/dev/browser-error-check.mjs http://127.0.0.1:3103
//
// Each made-up error carries a name, an email and an answer, and none of them may arrive.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { gunzipSync } from "node:zlib";

const base = process.argv[2] ?? "http://127.0.0.1:3103";
const SECRET = /\bava(?!script)|example\.com|my answer|4155550137|839201/i;
const arrived = [];
const standIn = createServer((req, res) => {
  const parts = [];
  req.on("data", (part) => parts.push(part));
  req.on("end", () => {
    res.writeHead(200, { "access-control-allow-origin": "*", "access-control-allow-headers": "*" });
    res.end("{}");
    // only what a browser sends: the site's server reports here too, and names no page it came from
    if (req.method !== "POST" || !req.headers.origin) return;
    const body = Buffer.concat(parts);
    arrived.push((body[0] === 0x1f ? gunzipSync(body) : body).toString("utf8"));
  });
}).listen(4999, "127.0.0.1");

const browser = await chromium.launch(
  process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM, args: ["--no-sandbox"] } : {}
);
let failed = 0;
const say = (ok, words) => {
  if (!ok) failed += 1;
  console.log(ok ? "ok  " : "FAIL", words);
};

/** Opens a page, breaks it, and gives back what arrived and when Sentry's code was asked for. */
async function broken(path, { cookies = [], breakIt, early = false, inFile = "" }) {
  arrived.length = 0;
  const context = await browser.newContext();
  const base2 = [["__clerk_db_jwt", "none"], ["__client_uat", "0"], ...cookies];
  await context.addCookies(base2.map(([name, value]) => ({ name, value, url: base })));
  const page = await context.newPage();
  if (early) await page.addInitScript(breakIt);
  // put at the end of the page's first own file, so that what it throws comes from there
  let put = false;
  if (inFile)
    await page.route("**/_next/static/**/*.js*", async (route) => {
      if (put) return route.continue();
      put = true;
      const file = await route.fetch();
      await route.fulfill({ response: file, body: `${await file.text()}\n;${inFile}` });
    });
  await page.goto(base + path, { waitUntil: "load" });
  await page.waitForTimeout(2500);
  if (!early && breakIt) await page.evaluate(breakIt);
  await page.waitForTimeout(6000);
  const files = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((file) => file.name.includes("/_next/static/"))
      .map((file) => file.name)
  );
  await context.close();
  return {
    events: arrived.map((text) => JSON.parse(text.split("\n")[2])),
    files,
    raw: arrived.join("\n"),
  };
}

/** A fault inside one of the site's own files: its name is put on the error's path, as a real one has it. */
const fault = (words, times = 1, more = "") => `(() => {
  const file = [...document.scripts].find((s) => s.src.includes("/_next/static/")).src;
  for (let i = 0; i < ${times}; i++) {
    const error = new TypeError(${JSON.stringify(words)});
    error.stack = "TypeError: " + error.message + "\\n    at send (" + file + ":1:" + (100 + i) + ")";
    ${more}
    setTimeout(() => { throw error; });
  }
})()`;

const quiet = await broken("/pricing", {});
say(quiet.events.length === 0, "a page with no fault sends nothing");
const one = await broken("/pricing?email=ava@example.com", {
  breakIt: fault("Cannot read properties of undefined (reading 'Ava')"),
});
say(one.events.length === 1, `a fault arrives (${one.events.length})`);
say(one.files.length > quiet.files.length, "the sending code is fetched only then");
say(!SECRET.test(one.raw), "no name and no email in it");
console.log(JSON.stringify(one.events[0], null, 1));
const words = await broken("/pricing", {
  breakIt: fault("Ava Smith, ava@example.com: my answer is B"),
});
say(
  words.events.length === 1 && !SECRET.test(words.raw),
  "a fault whose words quote a person arrives without them"
);
say(
  words.events[0]?.exception.values[0].value === "(words left out)",
  "and says that words were left out"
);
const many = await broken("/pricing", { breakIt: fault("a.b is not a function", 30) });
say(
  many.events.length > 0 && many.events.length <= 5,
  `30 faults on one page send 5 at most (${many.events.length})`
);
const foreign = await broken("/pricing", {
  breakIt: `setTimeout(() => { const e = new Error("x"); e.stack = "Error: x\\n    at a (chrome-extension://abc/b.js:1:2)"; throw e; })`,
});
say(foreign.events.length === 0, "a fault of a browser add-on sends nothing");
const promise = await broken("/pricing", {
  breakIt: fault("a.b is not a function").replace(
    "setTimeout(() => { throw error; })",
    "Promise.reject(error)"
  ),
});
say(promise.events.length === 1, "a promise nobody caught arrives too");
// a person's words in every place an error has for words (found by a blind tester, January 1)
for (const [where, path, words, more] of [
  ["the error's name", "/pricing", "x", `error.name = "AvaSmith";`],
  ["a function's name", "/pricing", "x", `error.stack = error.stack.replace("send", "Ava.smith");`],
  [
    "a file's name",
    "/pricing",
    "x",
    `error.stack += "\\n    at send (" + file.replace(/[^/]+$/, "ava-4155550137.js") + ":1:1)";`,
  ],
  [
    "a line written like a place in the code",
    "/pricing",
    "x\n    at Ava (http://h/ava.js:1:1)",
    "",
  ],
  ["a name in code", "/pricing", "AvaSmith is not defined", ""],
  ["the address", "/learn/practice/ava-smith", "x", ""],
]) {
  const tried = await broken(path, { breakIt: fault(words, 1, more) });
  const ok = tried.events.length > 0 && !SECRET.test(tried.raw);
  say(ok, `nothing personal through ${where} (${tried.events.length} arrived)`);
  if (!ok) console.log(tried.raw);
}
const PERSON = "Ava Smith ava@example.com 839201";
// found by a second blind tester: what breaks the cleaning itself, and what Sentry's own code reads on the page
for (const [what, more] of [
  ["a number as an error's words", "error.message = 839201;"],
  ["words that break when read", `error.message = { trim() { throw new Error("${PERSON}"); } };`],
  [
    "a name that breaks when read",
    `Object.defineProperty(error, "name", { get() { throw "Ava"; } });`,
  ],
  ["Sentry's settings on the page", `window.SENTRY_RELEASE = { id: "${PERSON}" };`],
  [
    "the numbers of the files",
    `window._debugIds = window._sentryDebugIds = { ["Error\\n    at x (" + file + ":1:1)"]: "${PERSON}" };`,
  ],
]) {
  const tried = await broken("/pricing", { breakIt: fault("x", 1, more) });
  const ok = tried.events.length <= 1 && !SECRET.test(tried.raw) && !/beforeSend/.test(tried.raw);
  say(ok, `nothing personal through ${what} (${tried.events.length} arrived)`);
  if (!ok) console.log(tried.raw);
}
const after = await broken("/pricing", {
  breakIt: `for (let i = 0; i < 8; i++) setTimeout(() => { const e = new Error("x" + i); e.stack = "Error: x\\n    at a (chrome-extension://abc/b.js:1:" + i + ")"; throw e; });
    setTimeout(() => { ${fault("a.b is not a function")} }, 500);`,
});
say(after.events.length === 1, "faults of an add-on do not silence a true one after them");

for (const [what, thrown, arrives] of [
  ["a thrown sentence", `"Ava Smith, 839201"`, 1],
  ["a thrown object", `{ name: "Ava Smith" }`, 1],
  ["an error of the browser's own", `new DOMException("Ava Smith", "InvalidStateError")`, 1],
  ["a request that was stopped", `new DOMException("Ava Smith", "AbortError")`, 0],
]) {
  const tried = await broken("/pricing", {
    inFile: `setTimeout(() => { throw ${thrown}; }, 2500);`,
  });
  const kind = tried.events[0]?.exception.values[0].type ?? "nothing";
  say(tried.events.length === arrives && !SECRET.test(tried.raw), `${what}: ${kind} arrived`);
}

await browser.close();
standIn.close();
console.log(failed ? `${failed} failed` : "all as it should be");
process.exit(failed ? 1 : 0);
