import type { Page } from "@playwright/test";
import sharp from "sharp";

// How clearly the thin lines of a formula are drawn, read from the pixels on the screen: "y = 2x + k" was read as
// "y - 2x + k" (founder, 2027-01-01). A line thinner than a pixel is spread over two of them, and pales.

type Kind = "equals" | "minus" | "plus" | "most" | "least" | "fraction" | "root";
type Spot = {
  kind: Kind;
  where: string;
  small: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
};
export type Sign = Spot & {
  /** How many separate lines are seen across the middle of the sign. */
  lines: number;
  /** The palest of its lines against what is behind it (1 is unseen). */
  contrast: number;
  /** For "=": the line against the gap between the two. */
  gap: number;
};

/** Every sign of the formulas in sight, in CSS pixels. */
const spots = (page: Page) =>
  page.evaluate(() => {
    const kinds: Record<string, string> = {
      "=": "equals",
      "−": "minus",
      "+": "plus",
      "≤": "most",
      "≥": "least",
    };
    const found: {
      kind: string;
      where: string;
      small: boolean;
      x: number;
      y: number;
      w: number;
      h: number;
    }[] = [];
    /** The explanation's larger text is a zoom of its own. */
    const emOf = (el: Element) =>
      parseFloat(getComputedStyle(el).fontSize) *
      (el as HTMLElement & { currentCSSZoom: number }).currentCSSZoom;
    const add = (kind: string, el: Element, r: DOMRect) => {
      const seen = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (r.top < 0 || r.bottom > innerHeight || !seen) return;
      const box = seen.closest("[data-quiz-shell]");
      if (!box || !(seen.contains(el) || el.contains(seen) || seen.closest(".katex"))) return;
      const where = el.closest("[role=radio]")
        ? "answer"
        : el.closest("[aria-label=Explanation]")
          ? "explanation"
          : "words";
      found.push({
        kind,
        where,
        small: !!el.closest(".msupsub"),
        x: r.x,
        y: r.y,
        w: r.width,
        h: r.height,
      });
    };
    for (const math of document.querySelectorAll("[data-quiz-shell] .katex-html")) {
      const walk = document.createTreeWalker(math, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const kind = kinds[n.textContent!.trim()];
        // the "=" of "≠" has its slash across the middle
        if (
          !kind ||
          n.parentElement!.previousElementSibling?.previousElementSibling?.querySelector(".rlap")
        )
          continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const r = range.getBoundingClientRect();
        // the sign itself sits from 0.64 em above the line to 0.14 em under it; the box holds the font's whole height
        const em = emOf(n.parentElement!);
        const middle = r.y + r.height / 2;
        const half = (kind === "minus" ? 0.28 : 0.56) * em;
        add(kind, n.parentElement!, new DOMRect(r.x, middle - half, r.width, 2 * half));
      }
      for (const line of math.querySelectorAll(".frac-line")) {
        const r = line.getBoundingClientRect();
        add("fraction", line, new DOMRect(r.x, r.y - 2.5, r.width, r.height + 5));
      }
      for (const svg of math.querySelectorAll(".sqrt svg")) {
        const r = svg.parentElement!.getBoundingClientRect();
        const em = emOf(svg);
        // right of the hook, where there is only the line
        add("root", svg, new DOMRect(r.x + em, r.y - 2, r.width - em, 0.22 * em + 2));
      }
    }
    return found;
  }) as Promise<Spot[]>;

const channel = (v: number) =>
  v <= 10.31475 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4;
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

/** Where a sign is cut through, as parts of its width: a plus left of its upright, "≤" and "≥" where they are open. */
const ACROSS: Partial<Record<Kind, [number, number]>> = {
  plus: [0.14, 0.34],
  most: [0.62, 0.84],
  least: [0.16, 0.38],
};

/** The lines met on the way through `light`: the strongest pixel of each, and the palest pixel between two. */
function linesIn(light: number[], back: number) {
  const ink = light.map((l) => ratio(l, back));
  const tops: number[] = [];
  const gaps: number[] = [];
  let low = Infinity;
  for (let i = 0; i < ink.length; i++) {
    const up = ink[i] > (ink[i - 1] ?? 1);
    let end = i;
    while (ink[end + 1] === ink[i]) end++;
    if (up && ink[i] > (ink[end + 1] ?? 1) && ink[i] > 1.25) {
      if (tops.length) gaps.push(low);
      tops.push(ink[i]);
      low = Infinity;
    }
    low = Math.min(low, ink[i]);
    i = Math.max(i, end);
  }
  return { tops, gaps };
}

/** Every sign in sight, with how clearly it is drawn. */
export async function signLines(page: Page): Promise<Sign[]> {
  const [all, shot, dpr] = [
    await spots(page),
    await page.screenshot({ animations: "allow", caret: "initial" }),
    await page.evaluate(() => devicePixelRatio),
  ];
  const { data, info } = await sharp(shot)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const light = (x: number, y: number) => {
    const at = (Math.min(y, info.height - 1) * info.width + Math.min(x, info.width - 1)) * 3;
    return (
      0.2126 * channel(data[at]) + 0.7152 * channel(data[at + 1]) + 0.0722 * channel(data[at + 2])
    );
  };
  const upTo = (from: number, to: number) => {
    const [a, b] = [
      Math.round(from * dpr),
      Math.max(Math.round(from * dpr) + 1, Math.round(to * dpr)),
    ];
    return Array.from({ length: b - a }, (_, i) => a + i);
  };
  return all.map((s) => {
    const rows = upTo(s.y, s.y + s.h);
    const [from, to] = ACROSS[s.kind] ?? [0.38, 0.62];
    const across = upTo(s.x + s.w * from, s.x + s.w * to);
    // what is behind a sign is most of what its middle is cut through; beside a fraction, for its digits are close
    const beside = s.kind === "fraction" || s.kind === "root";
    const back = median(
      (beside
        ? [s.x - 2 / dpr, s.x + s.w + 2 / dpr].map((x) => Math.round(x * dpr))
        : across
      ).flatMap((x) => rows.map((y) => light(x, y)))
    );
    const cuts = across.map((x) =>
      linesIn(
        rows.map((y) => light(x, y)),
        back
      )
    );
    if (LINES[s.kind] === 1 && s.kind !== "plus") {
      // one line, with a digit or a letter near it that may be cut through too
      const contrast = Math.min(...cuts.map((c) => Math.max(1, ...c.tops)));
      return { ...s, lines: contrast > 1 ? 1 : 0, contrast, gap: 0 };
    }
    const lines = median(cuts.map((c) => c.tops.length));
    const full = cuts.filter((c) => c.tops.length === lines);
    // its own lines are the strongest met: the pale edge of a slanted one is not a line
    const each = Array.from({ length: Math.min(lines, LINES[s.kind]) }, (_, i) =>
      median(full.map((c) => [...c.tops].sort((a, b) => b - a)[i]))
    );
    let contrast = s.kind === "plus" ? Math.max(...each, 1) : Math.min(...each, 99);
    if (s.kind === "plus") {
      // and across its upright, above the bar
      const mid = s.y + s.h / 2;
      const upright = upTo(mid - 0.2 * s.h, mid - 0.1 * s.h).map((y) => {
        const line = upTo(s.x + s.w * 0.3, s.x + s.w * 0.7).map((x) => light(x, y));
        return Math.max(...linesIn(line, back).tops, 1);
      });
      contrast = Math.min(contrast, median(upright));
    }
    const gap = lines > 1 ? contrast / median(full.map((c) => Math.max(...c.gaps))) : 0;
    return { ...s, lines, contrast: lines ? contrast : 1, gap };
  });
}

/** The lines that each sign has across its middle. */
export const LINES: Record<Kind, number> = {
  equals: 2,
  minus: 1,
  plus: 1,
  most: 3,
  least: 3,
  fraction: 1,
  root: 1,
};
