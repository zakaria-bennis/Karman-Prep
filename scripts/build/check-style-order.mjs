// Fails the build when two style files change places and a look flips with them.
//
// Two rules from different module files can be equally strong and set the same property of the same element. Then the
// one that comes last on the page wins, and Turbopack may put the files in another order whenever any page changes, so
// a look flips though nobody touched it. style-order.json keeps, for each such pair, the rule that wins today.
//
// Run after `npm run cf:build` or `next build`:
//
//   node scripts/build/check-style-order.mjs            compare with style-order.json
//   node scripts/build/check-style-order.mjs --write    take today's winners as the right ones
//
// When it fails: make the rule that should win stronger in its own file, by writing its class twice (.card.card), and
// the order no longer matters. --write only when the new look is the wanted one and somebody has looked at it.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import postcss from "postcss";

/** A rule's address, written the same way whatever the minifier did to its spaces. */
export function address(media, selector) {
  const plain = (text) =>
    text
      .replace(/\s+/g, " ")
      .replace(/\s*([>+~,:()=<])\s*/g, "$1")
      .replace(/["']/g, "")
      .trim();
  return `${media ? `@${plain(media)} ` : ""}${plain(selector)}`;
}

/** Every rule of one built style file, in its order: where it applies, and the properties it sets. */
export function rulesOf(css) {
  const rules = [];
  postcss.parse(css).walkRules((rule) => {
    const media = [];
    for (let at = rule.parent; at && at.type !== "root"; at = at.parent) {
      if (at.type !== "atrule") continue;
      if (/keyframes$/.test(at.name)) return;
      if (at.name === "media" || at.name === "container") media.unshift(at.params);
    }
    const props = new Map();
    rule.walkDecls((decl) => void props.set(decl.prop, decl.important === true));
    for (const selector of rule.selectors) rules.push({ at: address(media.join(" and "), selector), props });
  });
  return rules;
}

/**
 * The style files a page opens with, in the order the browser meets them: the root layout's first, then inwards.
 * (The list of `eagerFiles` in turbopack-output.mjs is alphabetical, so it says nothing about the order.)
 * @param {string} manifestSource
 * @param {string} entry e.g. "/school/(portal)/overview/page"
 * @returns {string[]}
 */
export function stylesInOrder(manifestSource, entry) {
  const sandbox = {};
  vm.runInNewContext(manifestSource, { globalThis: sandbox });
  const lists = sandbox.__RSC_MANIFEST?.[entry]?.entryCSSFiles;
  if (!lists) throw new Error(`no style files listed for ${entry}`);
  const files = new Set();
  const own = Object.entries(lists).filter(([name]) => /\/(layout|template|page)$/.test(name));
  for (const [, list] of own.sort(([a], [b]) => a.split("/").length - b.split("/").length || (/page$/.test(a) ? 1 : -1)))
    for (const { path } of list) files.add(path.replace(/^\/_next\//, "").replace(/\?.*$/, ""));
  return [...files];
}

/** Does this rule set that property, itself or through its short form (padding for padding-top)? */
export function sets(rule, prop) {
  for (const [name, important] of rule.props)
    if (!important && (name === prop || prop.startsWith(`${name}-`) || (name === "font" && prop === "line-height"))) return true;
  return false;
}

/**
 * Which of two rules comes last on a page: 1 the first named, 2 the other, 0 when one of them is not there.
 * @param {{ at: string, props: Map<string, boolean> }[][]} files the page's style files, in order
 * @param {{ wins: string, loses: string, prop: string }} tie
 */
export function lastOf(files, tie) {
  const last = { [tie.wins]: -1, [tie.loses]: -1 };
  let place = 0;
  for (const rules of files)
    for (const rule of rules) {
      place++;
      if (rule.at in last && sets(rule, tie.prop)) last[rule.at] = place;
    }
  if (last[tie.wins] < 0 || last[tie.loses] < 0) return 0;
  return last[tie.wins] > last[tie.loses] ? 1 : 2;
}

/** A portal's own rules can only meet others on that portal's pages. */
const HOME = { admin: /^\/admin/, school: /^\/school/, tutor: /^\/tutor/, join: /^\/join/, parent: /^\/dashboard\/parent/ };

/**
 * The pairs whose winner is another one than the kept one. A page that is not in `kept.pages` has no look to keep yet.
 * @param {Record<string, ReturnType<typeof rulesOf>[]>} pages each page's style files, in order
 * @param {{ pages: string[], files: Record<string, string>, ties: { wins: string, loses: string, props: string[], not?: string[] }[] }} kept
 */
export function flipped(pages, kept) {
  const found = [];
  for (const tie of kept.ties) {
    const homes = Object.entries(HOME).filter(([name]) => (tie.only ?? []).includes(name));
    for (const prop of tie.props) {
      const on = kept.pages.filter((page) => {
        if (!pages[page] || homes.some(([, home]) => !home.test(page))) return false;
        const now = lastOf(pages[page], { ...tie, prop });
        return now !== 0 && now !== (tie.not?.includes(page) ? 2 : 1);
      });
      if (on.length) found.push({ tie, prop, on });
    }
  }
  return found;
}

/** Every page's style files in the build at `dist`, in the browser's order. */
export function pagesOf(dist) {
  const chunks = join(dist, "static/chunks");
  const css = new Map();
  for (const file of readdirSync(chunks).filter((f) => f.endsWith(".css")))
    css.set(`static/chunks/${file}`, rulesOf(readFileSync(join(chunks, file), "utf8")));
  const pages = {};
  const entries = JSON.parse(readFileSync(join(dist, "server/app-paths-manifest.json"), "utf8"));
  for (const [entry, file] of Object.entries(entries)) {
    if (!entry.endsWith("/page") || entry.startsWith("/dev/") || entry.startsWith("/_")) continue;
    const manifest = join(dist, "server", file.replace(/\.js$/, "_client-reference-manifest.js"));
    if (!existsSync(manifest)) continue;
    const route = entry.replace(/\/\([^)]+\)/g, "").replace(/\/page$/, "") || "/";
    pages[route] = stylesInOrder(readFileSync(manifest, "utf8"), entry).map((name) => css.get(name) ?? []);
  }
  return pages;
}

/** The kept pairs with today's winners: pairs that no longer meet on any page are let go. */
export function kept(pages, before) {
  const names = Object.keys(pages).sort();
  const ties = [];
  for (const tie of before.ties) {
    const homes = Object.entries(HOME).filter(([name]) => (tie.only ?? []).includes(name));
    const here = names.filter((page) => !homes.some(([, home]) => !home.test(page)));
    const props = tie.props.filter((prop) => here.some((page) => lastOf(pages[page], { ...tie, prop })));
    if (!props.length) continue;
    const at = (n) => here.filter((page) => props.some((prop) => lastOf(pages[page], { ...tie, prop }) === n));
    const [first, second] = [at(1), at(2)];
    const swap = second.length > first.length;
    const not = swap ? first : second;
    ties.push({
      wins: swap ? tie.loses : tie.wins,
      loses: swap ? tie.wins : tie.loses,
      props,
      ...(tie.only?.length ? { only: tie.only } : {}),
      ...(not.length ? { not } : {}),
    });
  }
  return { pages: names, files: before.files, ties };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const record = join(dirname(fileURLToPath(import.meta.url)), "style-order.json");
  const dist = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? ".next";
  const before = JSON.parse(readFileSync(record, "utf8"));
  const pages = pagesOf(dist);
  const count = Object.keys(pages).length;
  if (count < 50) {
    console.error(`check-style-order: only ${count} pages found in ${dist}; run npm run cf:build first`);
    process.exit(1);
  }
  // the build writes a class as <code of its file>_<class>
  const named = (at) =>
    Object.entries(before.files).reduce((s, [code, file]) => s.replaceAll(`.${code}_`, `.`) + (at.includes(`.${code}_`) ? ` (${file})` : ""), at);
  if (process.argv.includes("--write")) {
    const now = kept(pages, before);
    writeFileSync(record, `${JSON.stringify(now, null, 2)}\n`);
    console.log(`check-style-order: ${now.ties.length} pairs written to ${record}`);
  } else {
    const met = before.ties.filter((tie) => Object.values(pages).some((page) => tie.props.some((prop) => lastOf(page, { ...tie, prop }))));
    // the codes come from the files' places: if none is found, the build names them in another way and nothing was checked
    if (before.ties.length && !met.length) {
      console.error("check-style-order: none of the kept pairs is in this build, so nothing was compared");
      process.exit(1);
    }
    const found = flipped(pages, before);
    for (const { tie, prop, on } of found)
      console.error(`  ${prop}: ${named(tie.loses)}\n    now wins over ${named(tie.wins)}\n    on ${on.slice(0, 4).join(", ")}${on.length > 4 ? ` and ${on.length - 4} more` : ""}`);
    if (found.length) {
      console.error(`check-style-order: ${found.length} looks flipped. What to do is at the top of this script.`);
      process.exit(1);
    }
    console.log(`check-style-order: ${met.length} pairs on ${count} pages, none flipped`);
  }
}
