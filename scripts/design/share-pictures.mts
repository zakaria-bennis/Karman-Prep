// The picture a shared link shows, one for each country page and admissions guide in each of its languages.
// What each one says is src/lib/marketing/search/share.ts; run this after it, or a score it uses, changes:
//   npx tsx scripts/design/share-pictures.mts
// It draws public/site/share/ again and takes away the pictures no page points at any more. Draw them on a Mac:
// the Bangla, Hindi, Urdu and Arabic letters are the system's own.
import { chromium } from "playwright";
import { mkdirSync, readdirSync, readFileSync, unlinkSync } from "node:fs";
import * as brandModule from "../../src/lib/brand/logo";
import * as shareModule from "../../src/lib/marketing/search/share";
import * as countriesModule from "../../src/lib/marketing/search/countries";
import * as languagesModule from "../../src/lib/marketing/search/countries/languages";
import * as statesModule from "../../src/lib/marketing/search/states";

// a .ts file read from an .mts one arrives whole under `default` in some versions of tsx
const whole = <T extends object>(m: T): T => ("default" in m ? (m.default as T) : m);
const { logoSvg, LOGO_TONES } = whole(brandModule);
const { countryCard, guideCard, stateCard, shareFile } = whole(shareModule);
const { BUILT_COUNTRIES } = whole(countriesModule);
const { LANGUAGES } = whole(languagesModule);
const { BUILT_STATES } = whole(statesModule);
type Lang = keyof typeof LANGUAGES;
type Card = NonNullable<ReturnType<typeof countryCard>>;

type Kind = Parameters<typeof shareFile>[0];

const REPO = new URL("../..", import.meta.url).pathname.replace(/\/$/, "");
const OUT = `${REPO}/public/site/share`;
mkdirSync(OUT, { recursive: true });
const data = (file: string, type: string) =>
  `data:${type};base64,${readFileSync(`${REPO}/${file}`).toString("base64")}`;
const font = (name: string, file: string) =>
  `@font-face{font-family:${name};src:url(${data(`src/app/fonts/web/${file}`, "font/woff2")});font-weight:100 900}`;
const tone = LOGO_TONES.light;

/** Our own two faces first, for the names and digits; then the face each language is read in (search.css). */
const LETTERS: Partial<Record<Lang, string>> = {
  bn: '"Kohinoor Bangla"',
  hi: '"Kohinoor Devanagari"',
  ar: "system-ui",
  ur: '"Noto Nastaliq Urdu"',
  zh: '"PingFang SC","Noto Sans SC","Microsoft YaHei"',
  // drawn on Linux in Pretendard; on a Mac it comes out in Apple SD Gothic Neo
  ko: '"Apple SD Gothic Neo",Pretendard,"Noto Sans KR","Malgun Gothic"',
};
/** Vietnamese is written in our alphabet with marks our faces lack: set in ours, a word would come out in two
 *  faces, so its whole picture is in the system's (search.css does the same on the page). Turkish is the same:
 *  ğ, ş, ı and İ are not in the part of our faces the site carries. */
const SYSTEM = 'Inter,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial';
const WHOLE: Partial<Record<Lang, string>> = { vi: SYSTEM, tr: SYSTEM };
const CSS = `
${font("Young", "young-serif-latin-400-normal.woff2")}
${font("Hanken", "hanken-grotesk-latin-wght-normal.woff2")}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;position:relative;color:#1d1a22;background:#f7faff}
.land{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 35%}
.haze{position:absolute;inset:0;background:rgba(247,250,255,.88)}
.card{position:absolute;inset:56px 72px 52px;display:grid;grid-template-columns:430px 1fr;gap:56px}
.say{display:flex;flex-direction:column;min-width:0;min-height:0}
.say svg{width:190px;display:block;flex:none}
h1{font-weight:400;margin-top:34px;letter-spacing:-.02em;line-height:1.05;text-wrap:balance}
.other h1{font-weight:700;letter-spacing:0;line-height:1.3}
.ur h1{line-height:1.9;margin-top:40px}
.ko{word-break:keep-all}
.note{margin-top:auto;font-weight:600;line-height:1.32;text-wrap:balance}
.other .note{line-height:1.5}
.ur .note{line-height:2}
.rows{display:grid;grid-auto-rows:1fr}
.row{display:flex;align-items:center;justify-content:space-between;gap:24px}
.row+.row{border-top:2px solid rgba(29,26,34,.16)}
.row p{font-size:36px;font-weight:700;line-height:1.2;text-wrap:balance}
.row p span{display:block;font-size:28px;font-weight:500;line-height:1.25}
.other .row p span{line-height:1.5}
.ur .row p{line-height:1.8}
.ur .row p span{line-height:1.9}
.row b{font-family:Young;font-weight:400;font-size:104px;line-height:1;letter-spacing:-.02em;color:#2449b8;white-space:nowrap}
.state .haze{background:rgba(247,255,253,.8)}
.state .row p{font-size:33px}
.state .row b{font-size:62px}
.guide .row b{font-size:58px}
.guide .row p{font-size:32px}
.guide .row p span{font-size:25px}`;

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
/** A state's picture stands in its own scene, a country's in the valley. */
function html(kind: Kind, lang: Lang, card: Card, land = "valley/still-day.webp"): string {
  const own = WHOLE[lang];
  const letters = own ?? LETTERS[lang];
  const words = own
    ? `${own},sans-serif`
    : letters
      ? `Hanken,${letters},sans-serif`
      : "Hanken,sans-serif";
  const heading = letters ? words : "Young,serif";
  return `<style>${CSS}body{font-family:${words}}h1{font-family:${heading}}</style>
<body class="${kind} ${lang} ${letters ? "other" : ""}" lang="${lang}" dir="${LANGUAGES[lang].rtl ? "rtl" : "ltr"}">
<img class="land" src="${data(`public/${land}`, "image/webp")}"><div class="haze"></div>
<div class="card"><div class="say">
${logoSvg("s", "light", ` style="--kl-ink:${tone.ink};--kl-shade:${tone.shade};--kl-tip:${tone.tip}"`)}
<h1>${escape(card.title)}</h1><p class="note">${escape(card.note)}</p></div>
<div class="rows">${card.rows
    .map(
      (r) =>
        `<div class="row"><p><bdi>${escape(r.name)}</bdi><span>${escape(r.about)}</span></p><b dir="ltr">${r.score}</b></div>`
    )
    .join("")}</div></div>`;
}

const browser = await chromium.launch({ executablePath: process.env.CHROME });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const drawn = new Set<string>();
async function draw(kind: Kind, slug: string, lang: Lang, card: Card, land?: string) {
  await page.setContent(html(kind, lang, card, land));
  // tsx wraps a function's name in a helper the page doesn't have
  await page.evaluate("globalThis.__name = (f) => f");
  // the largest title and note that leave each other room, and a check that nothing runs over
  const fault = await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
    const say = document.querySelector<HTMLElement>(".say")!;
    const h1 = say.querySelector("h1")!;
    const note = say.querySelector<HTMLElement>(".note")!;
    // a country's title is two lines: "SAT prep" and where
    const lines = () => h1.offsetHeight / parseFloat(getComputedStyle(h1).lineHeight);
    const most = document.body.classList.contains("country") ? 2.2 : 9;
    const fits = () =>
      lines() < most &&
      say.scrollWidth <= say.clientWidth + 1 &&
      say.scrollHeight <= say.clientHeight + 1 &&
      note.getBoundingClientRect().top - h1.getBoundingClientRect().bottom >= 22;
    let title = 76;
    let small = 29;
    const set = () => {
      h1.style.fontSize = `${title}px`;
      note.style.fontSize = `${small}px`;
    };
    for (set(); !fits() && title > 36; set()) {
      title -= 2;
      if (title < 60 && small > 23) small -= 0.5;
    }
    const wide = [...document.querySelectorAll(".row")].some(
      (r) => r.scrollWidth > r.clientWidth + 1 || r.scrollHeight > r.clientHeight + 1
    );
    return fits() && !wide ? null : `title ${title}px, a row too full: ${wide}`;
  });
  const name = shareFile(kind, slug, lang, card);
  if (fault) throw new Error(`${name} does not fit: ${fault}`);
  await page.screenshot({ path: `${OUT}/${name}`, type: "jpeg", quality: 86 });
  drawn.add(name);
  console.log(name);
}
for (const { slug } of BUILT_COUNTRIES)
  for (const lang of Object.keys(LANGUAGES) as Lang[])
    for (const kind of ["country", "guide"] as const) {
      const card = (kind === "guide" ? guideCard : countryCard)(slug, lang);
      if (card) await draw(kind, slug, lang, card);
    }
for (const { facts } of BUILT_STATES)
  await draw("state", facts.slug, "en", stateCard(facts.slug)!, `states/${facts.slug}-day.webp`);
await browser.close();
for (const old of readdirSync(OUT)) if (!drawn.has(old)) unlinkSync(`${OUT}/${old}`);
