"use client";
// The quiz screen drawn onto a canvas as it looks at this moment, for the last-question transition's pieces of glass
// to carry (introKit.ts): its glass, edges and words where the browser has laid them out, in the order it paints
// them, cut off where a pane cuts them off. What is on the page without being seen (a screen reader's words, typeset
// math's second copy) is left out, and so is its landscape.

/** On the page, never on the screen. */
const UNSEEN = ".kp-backdrop, .katex-mathml, .sr-only, script, style, template, noscript";
const CLEAR = /^(transparent|rgba\(0, 0, 0, 0\))$/;
/** The pictures wait no longer than this to be read. */
const PICTURES_MS = 250;
/** What a drawing's own rules say, written on its copy: a picture brings no style sheet. */
const DRAWN = [
  "color",
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "opacity",
  "display",
  "visibility",
];

type Box = { x: number; y: number; w: number; h: number };
type Clip = Box & { r: number[] };
type Pictures = ReadonlyMap<Element, HTMLImageElement>;
/** One stacking context: what it paints, lowest first. */
type Layer = { at: number; paint: (() => void) | Layer[] };
/** What an element takes from those it stands in. */
type Around = {
  layers: Layer[];
  at: number;
  alpha: number;
  clips: Clip[];
  line: { style: string; color: string } | null;
};

const num = (v: string) => parseFloat(v) || 0;

const meet = (a: Box, b: Box): Box => {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    x,
    y,
    w: Math.min(a.x + a.w, b.x + b.w) - x,
    h: Math.min(a.y + a.h, b.y + b.h) - y,
  };
};

/** Whether an element is there for a screen reader only: a box of a pixel that cuts off its words. */
export function unseen(el: Element, s: CSSStyleDeclaration, r: { width: number; height: number }) {
  if (el.matches(UNSEEN) || s.display === "none") return true;
  return r.width <= 1 && r.height <= 1 && s.position === "absolute" && s.overflow !== "visible";
}

/** The drawings (icons, figures, the root signs of math) read as pictures, for `drawCard` to paint. */
export async function picturesOf(card: HTMLElement): Promise<Pictures> {
  const out = new Map<Element, HTMLImageElement>();
  const frame = card.getBoundingClientRect();
  const reading = [...card.querySelectorAll<SVGSVGElement>("svg")].map(async (svg) => {
    const r = svg.getBoundingClientRect();
    const outside =
      r.right < frame.left || r.left > frame.right || r.bottom < frame.top || r.top > frame.bottom;
    if (!r.width || !r.height || outside || svg.parentElement?.closest("svg")) return;
    if (svg.closest(UNSEEN)) return;
    const copy = svg.cloneNode(true) as SVGSVGElement;
    const from = [svg, ...svg.querySelectorAll<SVGElement>("*")];
    [copy, ...copy.querySelectorAll<SVGElement>("*")].forEach((el, i) => {
      const s = getComputedStyle(from[i]);
      for (const name of DRAWN) el.style.setProperty(name, s.getPropertyValue(name));
    });
    // its words are painted with the page's own letters
    copy.querySelectorAll("foreignObject, text").forEach((el) => el.remove());
    copy.style.opacity = "1";
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    // a root sign's bar is drawn far too long and cut off by the box around it
    copy.setAttribute("width", String(Math.min(r.width, frame.width)));
    copy.setAttribute("height", String(r.height));
    copy.style.width = copy.style.height = "";
    const picture = new Image();
    picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
    await picture.decode();
    out.set(svg, picture);
  });
  await Promise.race([
    Promise.allSettled(reading),
    new Promise((go) => setTimeout(go, PICTURES_MS)),
  ]);
  return out;
}

/** The parts of "a, b(c, d), e", split at the commas that are not inside brackets. */
const parts = (list: string) => list.split(/,(?![^(]*\))/).map((p) => p.trim());

export function drawCard(card: HTMLElement, dpr: number, pictures: Pictures = new Map()) {
  const frame = card.getBoundingClientRect();
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(frame.width * dpr);
  canvas.height = Math.round(frame.height * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.scale(dpr, dpr);
  const whole: Box = { x: 0, y: 0, w: frame.width, h: frame.height };
  const glass =
    getComputedStyle(card).getPropertyValue("--quiz-panel").trim() || "rgba(255, 255, 255, 0.5)";
  // the landscape is not glass: it stays where it is (takeCard), in sight between the panes. Its own floor
  // color stands for it under the frosted ones, where it is only a blur
  const world = [...card.children].find((el) => el.querySelector(".kp-backdrop"));
  const floor = world ? getComputedStyle(world).backgroundColor : "";
  const boxOf = (r: DOMRect): Box => ({
    x: r.left - frame.left,
    y: r.top - frame.top,
    w: r.width,
    h: r.height,
  });
  const cornersOf = (s: CSSStyleDeclaration, b: Box) =>
    [
      s.borderTopLeftRadius,
      s.borderTopRightRadius,
      s.borderBottomRightRadius,
      s.borderBottomLeftRadius,
    ].map((v) => (v.endsWith("%") ? (num(v) / 100) * Math.min(b.w, b.h) : num(v)));
  const trace = (b: Box, r: number[]) => {
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, Math.max(0, b.w), Math.max(0, b.h), r);
  };

  /** Adds something to paint, where any of it can be seen. */
  const add = (around: Around, b: Box, paint: () => void) => {
    const seen = around.clips.reduce(meet, meet(whole, b));
    if (seen.w <= 0 || seen.h <= 0) return;
    const { clips, alpha } = around;
    around.layers.push({
      at: around.at,
      paint: () => {
        ctx.save();
        for (const c of clips) {
          trace(c, c.r);
          ctx.clip();
        }
        ctx.globalAlpha = alpha;
        paint();
        ctx.restore();
      },
    });
  };

  /** "linear-gradient(90deg, red 0%, blue 100%)" across a box; null for any other picture. */
  const gradient = (image: string, b: Box) => {
    const inside = /^linear-gradient\((.*)\)$/.exec(image)?.[1];
    if (!inside) return null;
    const stops = parts(inside);
    const turn = /^(-?[\d.]+)deg$/.exec(stops[0])?.[1];
    const side = /^to (\w+)$/.exec(stops[0])?.[1];
    if (turn !== undefined || stops[0].startsWith("to ")) stops.shift();
    const angle =
      ((turn !== undefined
        ? num(turn)
        : ({ top: 0, right: 90, bottom: 180, left: 270 }[side ?? "bottom"] ?? 180)) *
        Math.PI) /
      180;
    const [dx, dy] = [Math.sin(angle), -Math.cos(angle)];
    const half = (Math.abs(dx) * b.w + Math.abs(dy) * b.h) / 2;
    const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
    const g = ctx.createLinearGradient(
      cx - dx * half,
      cy - dy * half,
      cx + dx * half,
      cy + dy * half
    );
    try {
      stops.forEach((stop, i) => {
        const [, color, places] = /^(.*?)((?:\s+-?[\d.]+%)*)$/.exec(stop)!;
        const at = places.trim() ? places.trim().split(/\s+/).map(num) : [];
        for (const p of at.length ? at : [(100 * i) / Math.max(1, stops.length - 1)])
          g.addColorStop(Math.max(0, Math.min(1, p / 100)), color);
      });
    } catch {
      return null;
    }
    return g;
  };

  /** A box's own color, and its edge: a border, an outline, or a line drawn inside it as a shadow. */
  const paintBox = (around: Around, s: CSSStyleDeclaration, b: Box) => {
    if (b.w <= 0 || b.h <= 0) return;
    const corners = cornersOf(s, b);
    const color = CLEAR.test(s.backgroundColor) ? "" : s.backgroundColor;
    const image = s.backgroundImage;
    const pictured = !!image && image !== "none";
    const frosted = !!s.backdropFilter && s.backdropFilter !== "none";
    if (color || pictured || frosted)
      add(around, b, () => {
        trace(b, corners);
        if (color || (frosted && !pictured)) {
          ctx.fillStyle = color || glass;
          ctx.fill();
        }
        // the first is on top
        for (const one of pictured ? parts(image).reverse() : []) {
          const g = gradient(one, b);
          if (!g) continue;
          ctx.fillStyle = g;
          ctx.fill();
        }
        if (!frosted || !floor) return;
        ctx.globalCompositeOperation = "destination-over";
        ctx.fillStyle = floor;
        ctx.fill();
      });
    const line = (width: number, stroke: string, style: string, out: number) => {
      add(around, { x: b.x - out, y: b.y - out, w: b.w + 2 * out, h: b.h + 2 * out }, () => {
        const by = out - width / 2;
        trace(
          { x: b.x - by, y: b.y - by, w: b.w + 2 * by, h: b.h + 2 * by },
          corners.map((r) => Math.max(0, r + by))
        );
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        if (style === "dotted" || style === "dashed") ctx.setLineDash([width, width]);
        ctx.stroke();
      });
    };
    const inner = /((?:rgba?|color|oklab|oklch)\([^)]*\)) 0px 0px 0px ([\d.]+)px inset/.exec(
      s.boxShadow ?? ""
    );
    // it lies inside the border
    if (inner && num(inner[2]))
      line(
        num(inner[2]),
        inner[1],
        "solid",
        s.borderTopStyle === "none" ? 0 : -num(s.borderTopWidth)
      );
    const sides = (["Top", "Right", "Bottom", "Left"] as const).map((side) => ({
      width: s[`border${side}Style`] === "none" ? 0 : num(s[`border${side}Width`]),
      color: s[`border${side}Color`],
      style: s[`border${side}Style`],
    }));
    const [top] = sides;
    if (sides.every((x) => x.width === top.width && x.color === top.color)) {
      if (top.width && !CLEAR.test(top.color)) line(top.width, top.color, top.style, 0);
    } else
      sides.forEach(({ width, color: stroke, style }, i) => {
        if (!width || CLEAR.test(stroke)) return;
        add(around, b, () => {
          const [x0, x1] = [b.x, b.x + b.w];
          const [y0, y1] = [b.y, b.y + b.h];
          const h = width / 2;
          const ends = [
            [x0, y0 + h, x1, y0 + h],
            [x1 - h, y0, x1 - h, y1],
            [x0, y1 - h, x1, y1 - h],
            [x0 + h, y0, x0 + h, y1],
          ][i];
          ctx.beginPath();
          ctx.moveTo(ends[0], ends[1]);
          ctx.lineTo(ends[2], ends[3]);
          ctx.strokeStyle = stroke;
          ctx.lineWidth = width;
          if (style === "dotted" || style === "dashed") ctx.setLineDash([width, width]);
          ctx.stroke();
        });
      });
    if (s.outlineStyle && s.outlineStyle !== "none" && num(s.outlineWidth))
      line(
        num(s.outlineWidth),
        s.outlineColor,
        s.outlineStyle,
        num(s.outlineOffset) + num(s.outlineWidth)
      );
  };

  const write = (s: CSSStyleDeclaration, color: string) => {
    ctx.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    if ("letterSpacing" in ctx && s.letterSpacing !== "normal") ctx.letterSpacing = s.letterSpacing;
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = color;
  };
  /** Letters in a line of this height, whose own height is less. */
  const baseline = (y: number, h: number) => {
    const m = ctx.measureText("x");
    const [up, down] = [m.fontBoundingBoxAscent, m.fontBoundingBoxDescent];
    return y + (h - up - down) / 2 + up;
  };

  /** Words an explanation has made gray (explain/MarkLayer.tsx): the browser colors them, not a rule. */
  const grays =
    typeof CSS !== "undefined" && CSS.highlights
      ? [...CSS.highlights.entries()].filter(([name]) => name.startsWith("kp-gray-"))
      : [];
  const colorAt = (text: Text, from: number, s: CSSStyleDeclaration) => {
    for (const [name, highlight] of grays)
      for (const range of highlight)
        if ((range as Range).isPointInRange?.(text, from))
          return getComputedStyle(text.parentElement!, `::highlight(${name})`).color || s.color;
    return s.color;
  };

  /** Each word where the browser has put it. */
  const paintText = (around: Around, text: Text, s: CSSStyleDeclaration) => {
    const range = document.createRange();
    let last: Box | null = null;
    for (const m of text.data.matchAll(/\S+/g)) {
      range.setStart(text, m.index);
      range.setEnd(text, m.index + m[0].length);
      // a word broken over two lines is painted letter by letter
      const broken = range.getClientRects().length > 1;
      const pieces = broken ? [...m[0]] : [m[0]];
      let from = m.index;
      for (const piece of pieces) {
        range.setStart(text, from);
        range.setEnd(text, from + piece.length);
        const b = boxOf(range.getBoundingClientRect());
        const color = colorAt(text, from, s);
        from += piece.length;
        const said =
          s.textTransform === "uppercase"
            ? piece.toUpperCase()
            : s.textTransform === "lowercase"
              ? piece.toLowerCase()
              : piece;
        const start = last && Math.abs(last.y - b.y) < 2 ? last.x + last.w : b.x;
        last = b;
        add(around, b, () => {
          write(s, color);
          const y = baseline(b.y, b.h);
          ctx.fillText(said, b.x, y);
          if (!around.line) return;
          const size = Math.max(1, num(s.fontSize) / 16);
          ctx.beginPath();
          ctx.moveTo(start, y + size * 2.5);
          ctx.lineTo(b.x + b.w, y + size * 2.5);
          ctx.strokeStyle = around.line.color;
          ctx.lineWidth = size;
          if (around.line.style !== "solid") ctx.setLineDash([size, size * 1.5]);
          ctx.stroke();
        });
      }
    }
  };

  /** A drawing's words, with the turn and the size the drawing gives them. */
  const paintLabel = (around: Around, el: SVGTextContentElement) => {
    const s = getComputedStyle(el);
    const m = el.getScreenCTM();
    if (!m || s.visibility !== "visible") return;
    let at = 0;
    for (const node of el.childNodes) {
      const words = node.textContent ?? "";
      if (node instanceof Text && words.trim()) {
        const first = at + words.search(/\S/);
        add(around, boxOf(el.getBoundingClientRect()), () => {
          const p = el.getStartPositionOfChar(Math.min(first, el.getNumberOfChars() - 1));
          ctx.transform(m.a, m.b, m.c, m.d, m.e - frame.left, m.f - frame.top);
          write(s, s.fill);
          ctx.fillText(words.trim(), p.x, p.y);
        });
      }
      at += words.length;
    }
  };

  /** The words typed in a field, or those that wait in it. */
  const paintField = (
    around: Around,
    el: HTMLInputElement | HTMLTextAreaElement,
    s: CSSStyleDeclaration,
    b: Box
  ) => {
    const words = el.value || el.placeholder;
    if (!words || /^(checkbox|radio|range|file|hidden)$/.test(el.type)) return;
    add(around, b, () => {
      write(s, el.value ? s.color : getComputedStyle(el, "::placeholder").color);
      const high = el instanceof HTMLTextAreaElement ? num(s.lineHeight) || num(s.fontSize) : 0;
      const top = b.y + num(s.borderTopWidth) + num(s.paddingTop);
      const x = b.x + num(s.borderLeftWidth) + num(s.paddingLeft);
      const room = b.w - 2 * (x - b.x);
      const start = s.textAlign === "center" ? (room - ctx.measureText(words).width) / 2 : 0;
      ctx.fillText(words, x + Math.max(0, start), baseline(high ? top : b.y, high || b.h));
    });
  };

  /** Where an element is painted: lowest what is under its parent, then the page's flow, then what is placed. */
  const heightOf = (s: CSSStyleDeclaration, inherited: number) => {
    const z = s.zIndex === "auto" || !s.zIndex ? null : num(s.zIndex);
    const placed = !!s.position && s.position !== "static";
    if (z === null || z === 0) return placed || z === 0 ? 1 : inherited;
    return z < 0 ? 2 * z : 2 * z + 1;
  };
  const stacks = (s: CSSStyleDeclaration) =>
    (!!s.zIndex && s.zIndex !== "auto") ||
    s.position === "fixed" ||
    s.position === "sticky" ||
    num(s.opacity || "1") < 1 ||
    s.isolation === "isolate" ||
    [s.transform, s.filter, s.backdropFilter].some((v) => !!v && v !== "none") ||
    /transform|opacity/.test(s.willChange ?? "");

  const paintPseudo = (around: Around, el: Element, which: "::before" | "::after", b: Box) => {
    const s = getComputedStyle(el, which);
    if (!s.content || s.content === "none" || s.content === "normal" || s.display === "none")
      return;
    if (s.position !== "absolute" || s.visibility !== "visible") return;
    const own = getComputedStyle(el);
    // where it is placed, from inside the element's border; its own turn or stretch goes from its middle or side
    let x = b.x + num(own.borderLeftWidth) + num(s.left) + num(s.marginLeft);
    let y = b.y + num(own.borderTopWidth) + num(s.top) + num(s.marginTop);
    const edge = s.boxSizing === "border-box" ? 0 : 1;
    let w =
      num(s.width) +
      edge *
        (num(s.paddingLeft) +
          num(s.paddingRight) +
          num(s.borderLeftWidth) +
          num(s.borderRightWidth));
    let h =
      num(s.height) +
      edge *
        (num(s.paddingTop) +
          num(s.paddingBottom) +
          num(s.borderTopWidth) +
          num(s.borderBottomWidth));
    const m = /^matrix\(([^)]+)\)$/.exec(s.transform)?.[1].split(",").map(num);
    if (m) {
      const [ox, oy] = s.transformOrigin.split(" ").map(num);
      x += ox - ox * m[0] + m[4];
      y += oy - oy * m[3] + m[5];
      w *= m[0];
      h *= m[3];
    }
    const alpha = around.alpha * num(s.opacity || "1");
    if (alpha) paintBox({ ...around, alpha, at: heightOf(s, around.at) }, s, { x, y, w, h });
  };

  const walk = (el: Element, around: Around) => {
    if (el === world) return;
    const s = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    if (unseen(el, s, rect)) return;
    const alpha = around.alpha * num(s.opacity || "1");
    if (!alpha) return;
    const b = boxOf(rect);
    const shown = s.visibility === "visible" || !s.visibility;
    const at = heightOf(s, around.at);
    let here: Around = {
      ...around,
      at,
      alpha,
      clips: s.position === "fixed" ? [] : around.clips,
    };
    if (stacks(s)) {
      const layers: Layer[] = [];
      around.layers.push({ at, paint: layers });
      here = { ...here, layers, at: -Infinity };
    }
    if (s.textDecorationLine?.includes("underline"))
      here.line = { style: s.textDecorationStyle, color: s.textDecorationColor };

    if (el instanceof SVGSVGElement) {
      const picture = pictures.get(el);
      const w = Math.min(b.w, whole.w);
      if (shown && picture) add(here, b, () => ctx.drawImage(picture, b.x, b.y, w, b.h));
      for (const label of el.querySelectorAll<SVGTextContentElement>("text, text *"))
        paintLabel(here, label);
      for (const words of el.querySelectorAll("foreignObject"))
        [...words.children].forEach((child) => walk(child, here));
      return;
    }
    // the card's own color is its sky, not glass
    if (shown && el !== card && s.display !== "contents") {
      // words that run onto a second line have a box on each
      const boxes = s.display === "inline" ? [...el.getClientRects()].map(boxOf) : [b];
      for (const one of boxes) paintBox(here, s, one);
    }
    if (shown && el instanceof HTMLCanvasElement && el.width && el.height)
      add(here, b, () => ctx.drawImage(el, b.x, b.y, b.w, b.h));
    // a picture from another address would lock the canvas
    if (shown && el instanceof HTMLImageElement && el.complete && el.naturalWidth) {
      const own = new URL(el.currentSrc || el.src, location.href);
      if (own.origin === location.origin || own.protocol === "data:" || own.protocol === "blob:")
        add(here, b, () => ctx.drawImage(el, b.x, b.y, b.w, b.h));
    }
    if (shown && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement))
      paintField(here, el, s, b);

    const cuts = [s.overflowX, s.overflowY].some((v) => !!v && v !== "visible");
    const inside: Around = {
      ...here,
      at: here.at === -Infinity ? 0 : here.at,
      clips:
        cuts && el !== card && s.display !== "contents" && s.display !== "inline"
          ? [...here.clips, { ...b, r: cornersOf(s, b) }]
          : here.clips,
    };
    if (shown) paintPseudo(inside, el, "::before", b);
    for (const child of el.childNodes) {
      if (child instanceof Text) {
        if (shown && child.data.trim()) paintText(inside, child, s);
      } else if (child instanceof Element && !(el instanceof HTMLTextAreaElement))
        walk(child, inside);
    }
    if (shown) paintPseudo(inside, el, "::after", b);
  };

  const layers: Layer[] = [];
  walk(card, { layers, at: 0, alpha: 1, clips: [], line: null });
  const paint = (all: Layer[]) => {
    for (const { paint: one } of [...all].sort((a, b) => a.at - b.at || 0))
      if (typeof one === "function") one();
      else paint(one);
  };
  paint(layers);
  return canvas;
}
