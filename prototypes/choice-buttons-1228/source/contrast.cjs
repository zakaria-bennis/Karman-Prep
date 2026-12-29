// The worst contrast of every word and letter against the real pixels behind it. node contrast.cjs [idea]
const { chromium } = require("playwright");
const sharp = require("sharp");
const lum = (c) => {
  const [r, g, b] = c.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  const idea = process.argv[2];
  await Promise.all(
    ["dark", "light"].map(async (mode) => {
      for (const q of ["math", "read"])
        for (const w of [1440, 390]) {
          const p = await b.newPage({ viewport: { width: w, height: w > 500 ? 900 : 844 }, hasTouch: w < 500, isMobile: w < 500 });
          await p.goto(`http://127.0.0.1:4331/?idea=${idea}&q=${q}&mode=${mode}`);
          await p.waitForSelector("[data-idea]");
          await p.waitForTimeout(4000);
          await p.click('[data-cross="A"]');
          await p.click('[data-ink-choice="B"] [role="radio"]');
          await p.locator('[data-ink-choice="A"]').scrollIntoViewIfNeeded();
          await p.waitForTimeout(800);
          const items = await p.evaluate(() =>
            [...document.querySelectorAll('[data-idea] :is([class*="slot"] [class*="calc"],[class*="word"],[class*="badge"],[class*="label"],[class*="struck"],[class*="heads"] span)')].flatMap((e) => {
              let r = e.getBoundingClientRect();
              // a letter in a circle or a square: only the middle, inside its edge
              if (/badge|calc/.test(e.className)) r = new DOMRect(r.x + 8, r.y + 8, r.width - 16, r.height - 16);
              const top = document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2);
              if (!r.width || r.top < 70 || r.bottom > innerHeight - 70) return [];
              const strip = document.querySelector('[class*="strip"]');
              if (strip && !strip.contains(e) && r.bottom > strip.getBoundingClientRect().top) return [];
              let o = 1;
              for (let n = e; n; n = n.parentElement) o *= +getComputedStyle(n).opacity;
              return [{ t: e.className.replace(/_/g, " ").trim().split(" ")[0] + ":" + e.textContent.slice(0, 12), o, c: getComputedStyle(e).color.match(/[\d.]+/g).slice(0, 3).map(Number), x: r.x, y: r.y, w: r.width, h: r.height }];
            })
          );
          await p.addStyleTag({ content: '[data-idea] *{color:transparent!important;transition:none!important}[data-idea] [class*="struck"]::after{display:none}' });
          await p.waitForTimeout(200);
          const { data, info } = await sharp(await p.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
          let worst = [99];
          for (const i of items)
            for (let y = Math.ceil(i.y); y < i.y + i.h - 1; y += 2)
              for (let x = Math.ceil(i.x); x < i.x + i.w - 1; x += 2) {
                const k = (y * info.width + x) * 3;
                const bg = [data[k], data[k + 1], data[k + 2]];
                const v = ratio(i.c.map((c, n) => c * i.o + bg[n] * (1 - i.o)), bg);
                if (v < worst[0]) worst = [+v.toFixed(2), i.t];
              }
          console.log(idea, mode, q, w, items.length, "worst", ...worst);
          await p.close();
        }
    })
  );
  await b.close();
})();
