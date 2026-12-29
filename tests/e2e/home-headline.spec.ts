// The home page's headline arrives in place and stays in place (2026-12-10). Two faults were seen on a
// phone on a production build (2026-12-09):
//   - on a second visit in the same tab, the opening's words rose from a line below with nothing to clip
//     them (film.css ks-rise beat painted.css), so "Our" sat over "average" and the number's pill over the
//     next word for about a second;
//   - on a first visit the words arrived in the stand-in face, then jumped when the headline's face came
//     in, about 3 s in (the opening waited on document.fonts.ready, already settled).
// Since the home intro (2026-12-11, components/site/home/intro) the headline waits behind it on a first
// visit and arrives as the intro leaves, about 5 s in, so each visit is watched for 8 s.
//
// For a phone (440 x 956, touch) and a laptop (1440 x 900), with motion on, the headline is sampled every
// 100 ms for 8 s from the moment it is in the page, on a first visit and again after a reload (the same
// tab, so the opening does not play twice). Then, all printed before anything is checked:
//   - once any word shows, no word moves in the page's layout and the headline's height holds (1 px);
//   - a word that shows (half seen or more) is on its own line, never a line low or high;
//   - at the end no two words, nor a word and the number's pill, cover each other (by a quarter of a
//     line or more: the pill's own shape reaches a few pixels into the lines beside it).
// No account is used; the page shows no question text.
import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ retries: 0 });
// a first visit, a reload and 8 s of samples each: about 25 s. Every wait inside has its own limit
test.setTimeout(60_000);

const SIZES = [
  { name: "phone", viewport: { width: 440, height: 956 }, touch: true },
  { name: "laptop", viewport: { width: 1440, height: 900 }, touch: false },
] as const;
const WATCH_MS = 8000;

type Word = {
  text: string;
  /** the word's place in the page's layout (no transforms) */
  left: number;
  top: number;
  width: number;
  /** how far the word as drawn sits from its own line, in lines (transforms included) */
  drift: number;
  opacity: number;
  /** the word as drawn, for the end's cover check */
  box: { x: number; y: number; w: number; h: number };
};
type Sample = { t: number; height: number; words: Word[] };

/** Installs a sampler that starts with the document: every 100 ms, once the headline is there. */
async function watch(page: Page) {
  await page.addInitScript((ms: number) => {
    const w = window as unknown as { __samples: unknown[]; __done: boolean };
    w.__samples = [];
    w.__done = false;
    let t0 = -1;
    const read = () => {
      const h1 = document.querySelector<HTMLElement>("section.claim h1");
      if (!h1) return;
      const now = performance.now();
      if (t0 < 0) t0 = now;
      const parts = [
        ...h1.querySelectorAll<HTMLElement>(":scope .w"),
        ...h1.querySelectorAll<HTMLElement>(":scope .keep"),
      ];
      const words = parts.map((part) => {
        const drawn = (part.querySelector(":scope > span.claim-pill, :scope > span") ??
          part) as HTMLElement;
        const line = part.getBoundingClientRect();
        const b = drawn.getBoundingClientRect();
        const mid = (r: DOMRect) => r.y + r.height / 2;
        return {
          text: part.textContent?.trim() ?? "",
          left: part.offsetLeft,
          top: part.offsetTop,
          width: part.offsetWidth,
          drift: line.height ? (mid(b) - mid(line)) / line.height : 0,
          // as a visitor sees it: while the opening plays, the number's phrase is hidden by its outer part
          // and its pill inside still reads 1, so both count
          opacity: Number(getComputedStyle(drawn).opacity) * Number(getComputedStyle(part).opacity),
          box: { x: b.x, y: b.y, w: b.width, h: b.height },
        };
      });
      w.__samples.push({ t: Math.round(now - t0), height: h1.offsetHeight, words });
      if (now - t0 >= ms) {
        w.__done = true;
        clearInterval(timer);
      }
    };
    const timer = setInterval(read, 100);
  }, WATCH_MS);
}

async function samples(page: Page): Promise<Sample[]> {
  await page.waitForFunction(() => (window as unknown as { __done: boolean }).__done, null, {
    timeout: 20_000,
  });
  return page.evaluate(() => (window as unknown as { __samples: Sample[] }).__samples);
}

function check(name: string, all: Sample[]) {
  const shown = all.filter((s) => s.words.some((w) => w.opacity > 0.01));
  const first = shown[0];
  const moved: string[] = [];
  const low: string[] = [];
  for (const s of shown) {
    if (Math.abs(s.height - first.height) > 1)
      moved.push(`${s.t} ms: headline ${first.height} -> ${s.height} px tall`);
    s.words.forEach((w, i) => {
      const was = first.words[i];
      if (
        Math.abs(w.left - was.left) > 1 ||
        Math.abs(w.top - was.top) > 1 ||
        Math.abs(w.width - was.width) > 1
      )
        moved.push(
          `${s.t} ms: "${w.text}" from ${was.left},${was.top} (${was.width} wide) to ${w.left},${w.top} (${w.width} wide)`
        );
      if (w.opacity >= 0.5 && Math.abs(w.drift) > 0.3)
        low.push(`${s.t} ms: "${w.text}" ${w.drift.toFixed(2)} lines off its line`);
    });
  }
  const end = all.at(-1)!;
  const cover: string[] = [];
  end.words.forEach((a, i) =>
    end.words.slice(i + 1).forEach((b) => {
      const x = Math.min(a.box.x + a.box.w, b.box.x + b.box.w) - Math.max(a.box.x, b.box.x);
      const y = Math.min(a.box.y + a.box.h, b.box.y + b.box.h) - Math.max(a.box.y, b.box.y);
      // the number's phrase holds its pill: a word inside the other is the same word. The pill is a
      // little taller than its line and tilted, so its box reaches 3 to 5 px into the lines above and
      // below by design (CI, 2026-12-10): a cover counts when it takes a quarter of a line or more, as a
      // word a line out of place does
      const line = Math.min(a.box.h, b.box.h);
      if (x > 1 && y > line / 4 && !a.text.includes(b.text) && !b.text.includes(a.text))
        cover.push(`"${a.text}" and "${b.text}" cover ${x.toFixed(1)} x ${y.toFixed(1)} px`);
    })
  );
  console.log(
    `[home-headline] ${name}: ${all.length} samples over ${end.t} ms, words show from ${first?.t ?? "never"} ms; ` +
      `${first?.height ?? 0} px tall, ${end.words.length} words` +
      [...moved.slice(0, 8), ...low.slice(0, 8), ...cover].map((l) => `\n    ${l}`).join("")
  );
  expect.soft(first, `${name}: the headline shows within ${WATCH_MS} ms`).toBeTruthy();
  expect.soft(moved, `${name}: nothing in the headline moves once it shows`).toEqual([]);
  expect.soft(low, `${name}: every word that shows is on its own line`).toEqual([]);
  expect.soft(cover, `${name}: no word covers another at the end`).toEqual([]);
}

for (const size of SIZES) {
  test(`the home headline arrives in place and stays: ${size.name}`, async ({
    browser,
    request,
  }) => {
    // the first build of the home page under next dev, so the samples watch the page and not the build
    await request.get("/", { timeout: 30_000 });
    const context = await browser.newContext({
      viewport: size.viewport,
      isMobile: size.touch,
      hasTouch: size.touch,
      // the suite asks for reduced motion (playwright.config.ts), which shows the headline at once: this
      // test watches the opening itself
      reducedMotion: "no-preference",
    });
    const page = await context.newPage();
    await watch(page);

    await page.goto("/", { timeout: 30_000 });
    check(`${size.name}, first visit`, await samples(page));

    // the same tab again: the opening has played, so the words are simply there
    await page.reload({ timeout: 30_000 });
    check(`${size.name}, second visit`, await samples(page));

    await context.close();
  });
}
