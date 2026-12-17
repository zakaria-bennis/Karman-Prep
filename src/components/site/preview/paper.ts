/*
 * Karman's paper, drawn on a canvas behind real HTML (the home page preview, 2026-12-04).
 *
 * - The words stay ordinary text, laid out by the browser. Any element marked `data-cut` inside the host is
 *   cut clean through the paper instead of printed on it, exactly where the browser put its letters, so the
 *   landscape behind the page shows through. Each cut starts with a zero-size probe (`.pv-bl`) whose bottom
 *   edge is the text's baseline.
 * - The cut has a thin shade on the edge the light comes from, as if the paper had thickness.
 * - `draw(zoom)` scales the cuts about one point (the opening's dive), as if the camera moved toward the
 *   paper; the paper itself stays a full sheet.
 * - A sheet (`sheet: true`) has rounded corners and a soft shadow, with `bleed` pixels of canvas round it
 *   for the shadow. Otherwise the paper fills the whole canvas.
 * - The colors come from the host's `--pv-paper` and `--pv-shade` and follow the light and dark switch.
 * - `ok()` says whether the canvas really draws. Under memory pressure iOS can hand back no canvas, or one
 *   that silently draws nothing; the pages then keep their plain HTML number on plain paper.
 */

export interface PaperOptions {
  host: HTMLElement;
  canvas: HTMLCanvasElement;
  sheet?: boolean;
  bleed?: number;
}

interface Cut {
  text: string;
  font: string;
  spacing: string;
  x: number;
  base: number;
  size: number;
}

/** Device pixels per CSS pixel: never more than two, so a phone's paper costs what a laptop's does. */
const MAX_DPR = 2;
const TOOTH = 192;

const rgb = (css: string): [number, number, number] => {
  const m = css.match(/[\d.]+/g);
  return m && m.length >= 3 ? [+m[0], +m[1], +m[2]] : [245, 238, 226];
};

export class Paper {
  private ctx: CanvasRenderingContext2D | null;
  private edge: HTMLCanvasElement = document.createElement("canvas");
  private cuts: Cut[] = [];
  private w = 0;
  private h = 0;
  private dpr = 1;
  private bleed: number;
  private radius = 0;
  private color: [number, number, number] = [245, 238, 226];
  private shade = "rgba(40, 28, 12, 0.3)";
  private keyline = "rgba(29, 26, 34, 0.5)";
  private dark = false;
  private tooth: CanvasPattern | null = null;
  private zoom = 1;
  /** True while the edge picture (makeEdge) matches the layout and the colors. */
  private edged = false;
  /** The colors changed since the edge picture was made. */
  private stale = false;
  /** Only needed while the edge picture is made; kept at 1x1 the rest of the time. */
  private shadow: HTMLCanvasElement = document.createElement("canvas");
  private at = { x: 0, y: 0 };
  /** Whether this browser's canvas can space letters like the page. Where it cannot, the cut text is set
   *  with no extra spacing in the page too, so the hole and the letters stay the same width. */
  private spaced = false;

  constructor(private o: PaperOptions) {
    /* dev only: ?nocanvas behaves as if the canvas could not start, to check the plain number */
    const fail = process.env.NODE_ENV !== "production" && /[?&]nocanvas\b/.test(location.search);
    this.ctx = fail ? null : o.canvas.getContext("2d");
    this.spaced = !!this.ctx && "letterSpacing" in this.ctx;
    this.shadow.width = this.shadow.height = 1;
    this.bleed = o.sheet ? (o.bleed ?? 48) : 0;
    /* a canvas finds the page's own typefaces only while it sits inside the page's tree (a detached one
       falls back to Georgia), so the helper canvases live, hidden, inside the host */
    for (const c of [this.edge, this.shadow]) {
      c.hidden = true;
      c.style.display = "none";
      o.host.append(c);
    }
  }

  /** Takes the helper canvas back out of the page. */
  dispose() {
    this.edge.remove();
    this.shadow.remove();
  }

  /** Measures the host and its cuts again: on start, on resize, and when the fonts arrive. */
  layout() {
    const { host, canvas } = this.o;
    /* layout sizes and positions, not the box on screen: the words may be mid-zoom or mid-flight when this
       runs, and a transform must not move the cut */
    this.w = host.clientWidth;
    this.h = host.clientHeight;
    this.dpr = Math.min(devicePixelRatio || 1, MAX_DPR);
    const b = this.bleed;
    canvas.width = Math.max(1, Math.round((this.w + b * 2) * this.dpr));
    canvas.height = Math.max(1, Math.round((this.h + b * 2) * this.dpr));
    this.edge.width = canvas.width;
    this.edge.height = canvas.height;
    this.edged = false;
    const style = getComputedStyle(host);
    this.radius = parseFloat(style.borderTopLeftRadius) || 0;
    const marked = [...host.querySelectorAll<HTMLElement>("[data-cut]")];
    if (!this.spaced) for (const el of marked) el.style.letterSpacing = "0px";
    this.cuts = marked.map((el) => {
      const s = getComputedStyle(el);
      const size = parseFloat(s.fontSize);
      const probe = el.querySelector<HTMLElement>(".pv-bl");
      const at = within(probe ?? el, host);
      return {
        text: (el.textContent ?? "").replace(/\u00a0/g, " "),
        font: `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`,
        spacing: s.letterSpacing === "normal" ? "0px" : s.letterSpacing,
        x: at.x,
        base: probe ? at.y + probe.offsetHeight : at.y + size * 0.8,
        size,
      };
    });
    this.paint();
  }

  /** True when the canvas really draws: call it after `draw(1, …)`. It reads one pixel of paper near the
   *  top edge, where no cut falls, and expects it solid. */
  ok(): boolean {
    const g = this.ctx;
    if (!g || this.w < 8 || this.h < 8) return false;
    try {
      const x = Math.round((this.bleed + this.w / 2) * this.dpr);
      const y = Math.round((this.bleed + 3) * this.dpr);
      return g.getImageData(x, y, 1, 1).data[3] > 200;
    } catch {
      return false;
    }
  }

  /** Reads the mode's colors from the host. The cut's edge picture is only rebuilt when they changed;
   *  `quick` (while the light and dark switch eases) keeps the old one until the colors settle. */
  paint(quick = false) {
    const style = getComputedStyle(this.o.host);
    const color = rgb(style.getPropertyValue("--pv-paper") || "rgb(245, 238, 226)");
    const shade = style.getPropertyValue("--pv-shade").trim() || this.shade;
    const keyline = style.getPropertyValue("--pv-edge").trim() || this.keyline;
    const changed =
      color.join() !== this.color.join() || shade !== this.shade || keyline !== this.keyline;
    this.color = color;
    this.shade = shade;
    this.keyline = keyline;
    if (changed) this.stale = true;
    if (this.stale && !quick) {
      this.edged = false;
      this.stale = false;
    }
    const dark = color[0] + color[1] + color[2] < 300;
    if (dark !== this.dark || !this.tooth) {
      this.dark = dark;
      this.tooth = this.makeTooth(dark);
    }
  }

  /** The paper's tooth: a small tile of fibres, lighter and darker specks, repeated. */
  private makeTooth(dark: boolean): CanvasPattern | null {
    const c = document.createElement("canvas");
    c.width = c.height = TOOTH;
    const g = c.getContext("2d");
    if (!g || !this.ctx) return null;
    const img = g.createImageData(TOOTH, TOOTH);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rnd();
      const light = v > 0.5;
      const a = Math.abs(v - 0.5) * (dark ? 22 : 30);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = light ? 255 : dark ? 0 : 70;
      img.data[i + 3] = a;
    }
    g.putImageData(img, 0, 0);
    /* a few long fibres */
    g.strokeStyle = dark ? "rgba(255,255,255,0.035)" : "rgba(90,70,40,0.05)";
    g.lineWidth = 0.7;
    for (let k = 0; k < 26; k++) {
      const x = rnd() * TOOTH,
        y = rnd() * TOOTH,
        a = rnd() * Math.PI,
        l = 6 + rnd() * 18;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(
        x + Math.cos(a) * l * 0.5 + 2,
        y + Math.sin(a) * l * 0.5,
        x + Math.cos(a) * l,
        y + Math.sin(a) * l
      );
      g.stroke();
    }
    return this.ctx.createPattern(c, "repeat");
  }

  /** A point well inside the left stroke of the first "0" of the first cut, in the host's CSS pixels: the
   *  spot the opening dives through. */
  zero(): { x: number; y: number; stroke: number } {
    const cut = this.cuts[0];
    if (!cut) return { x: this.w / 2, y: this.h / 2, stroke: 20 };
    const i = cut.text.indexOf("0");
    const probe = document.createElement("canvas");
    probe.hidden = true;
    probe.style.display = "none";
    this.o.host.append(probe);
    try {
      return this.findZero(cut, i, probe);
    } finally {
      probe.remove();
    }
  }

  private findZero(cut: Cut, i: number, probe: HTMLCanvasElement) {
    const g = probe.getContext("2d");
    if (!g || i < 0) return { x: cut.x, y: cut.base - cut.size * 0.35, stroke: cut.size * 0.12 };
    g.font = cut.font;
    setSpacing(g, cut.spacing);
    const from = g.measureText(cut.text.slice(0, i)).width;
    const to = g.measureText(cut.text.slice(0, i + 1)).width;
    probe.width = Math.ceil(to - from + 8);
    probe.height = Math.ceil(cut.size * 1.2);
    g.font = cut.font;
    setSpacing(g, cut.spacing);
    g.fillText("0", 4, cut.size);
    const y = Math.round(cut.size - cut.size * 0.35);
    const row = g.getImageData(0, y, probe.width, 1).data;
    let a = -1,
      b = -1;
    for (let x = 0; x < probe.width; x++) {
      const on = row[x * 4 + 3] > 160;
      if (on && a < 0) a = x;
      if (!on && a >= 0) {
        b = x;
        break;
      }
    }
    if (a < 0 || b < 0)
      return { x: cut.x + from + 6, y: cut.base - cut.size * 0.35, stroke: cut.size * 0.1 };
    /* not the stroke's middle: the point that splits the stroke as it splits the screen, so the paper on
       either side of it leaves the screen at the same zoom */
    const left = cut.x + from + a - 4;
    const k = Math.min(0.85, Math.max(0.15, left / Math.max(1, this.w)));
    return { x: left + (b - a) * k, y: cut.base - cut.size * 0.35, stroke: b - a };
  }

  /** The edge picture at rest: the soft shadow each cut's edge casts into it, and the keyline. */
  private makeEdge(cutAll: CutAll) {
    const e = this.edge.getContext("2d");
    const sh = this.shadow.getContext("2d");
    if (!e || !sh) return;
    const W = this.edge.width,
      H = this.edge.height;
    this.shadow.width = W;
    this.shadow.height = H;
    const size = this.cuts[0].size;
    const place = (c: CanvasRenderingContext2D) => c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    /* the paper as a mask: everything but the cuts */
    sh.setTransform(1, 0, 0, 1, 0, 0);
    sh.globalCompositeOperation = "source-over";
    sh.clearRect(0, 0, W, H);
    sh.fillStyle = "#000";
    sh.fillRect(0, 0, W, H);
    place(sh);
    sh.globalCompositeOperation = "destination-out";
    cutAll(sh);
    /* its shadow, kept only where it falls inside the cuts */
    e.setTransform(1, 0, 0, 1, 0, 0);
    e.globalCompositeOperation = "source-over";
    e.clearRect(0, 0, W, H);
    e.save();
    e.shadowColor = this.shade;
    e.shadowBlur = Math.max(2, size * 0.035) * this.dpr;
    e.shadowOffsetX = Math.max(1, size * 0.008) * this.dpr;
    e.shadowOffsetY = Math.max(1.5, size * 0.016) * this.dpr;
    e.drawImage(this.shadow, 0, 0);
    e.restore();
    e.globalCompositeOperation = "destination-out";
    e.drawImage(this.shadow, 0, 0);
    /* and the keyline round the inside of each cut */
    e.globalCompositeOperation = "source-over";
    place(e);
    e.strokeStyle = this.keyline;
    e.lineJoin = "round";
    e.lineWidth = Math.max(1, size * 0.006) * 2;
    for (const cut of this.cuts) {
      e.font = cut.font;
      setSpacing(e, cut.spacing);
      e.strokeText(cut.text, cut.x + this.bleed, cut.base + this.bleed);
    }
    e.globalCompositeOperation = "destination-in";
    e.fillStyle = "#000";
    cutAll(e);
    e.globalCompositeOperation = "source-over";
    /* the mask is not needed again until the next layout: give its memory back */
    this.shadow.width = this.shadow.height = 1;
    this.edged = true;
  }

  /** Draws the sheet, its tooth and its cuts, the cuts scaled `zoom` times about `at` (CSS pixels). */
  draw(zoom = this.zoom, at = this.at) {
    const g = this.ctx;
    if (!g) return;
    this.zoom = zoom;
    this.at = at;
    const { canvas } = this.o;
    const b = this.bleed;
    const [r, gr, bl] = this.color;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.o.sheet) {
      g.save();
      g.shadowColor = this.dark ? "rgba(0, 0, 0, 0.45)" : "rgba(40, 26, 14, 0.24)";
      g.shadowBlur = 44;
      g.shadowOffsetY = 20;
      g.fillStyle = `rgb(${r}, ${gr}, ${bl})`;
      g.beginPath();
      g.roundRect(b, b, this.w, this.h, this.radius);
      g.fill();
      g.restore();
      g.save();
      g.beginPath();
      g.roundRect(b, b, this.w, this.h, this.radius);
      g.clip();
    } else {
      g.fillStyle = `rgb(${r}, ${gr}, ${bl})`;
      g.fillRect(0, 0, this.w, this.h);
    }
    if (this.tooth) {
      g.fillStyle = this.tooth;
      g.fillRect(b, b, this.w, this.h);
    }
    if (this.o.sheet) g.restore();

    /* the cuts, through the paper */
    const ax = at.x + b,
      ay = at.y + b;
    const place = (c: CanvasRenderingContext2D) => {
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.translate(ax, ay);
      c.scale(zoom, zoom);
      c.translate(-ax, -ay);
    };
    const cutAll = (c: CanvasRenderingContext2D, dx = 0, dy = 0) => {
      for (const cut of this.cuts) {
        c.font = cut.font;
        setSpacing(c, cut.spacing);
        c.fillText(cut.text, cut.x + b + dx, cut.base + b + dy);
      }
    };
    place(g);
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = "#000";
    cutAll(g);

    /* the paper's thickness: at rest, each cut's edge casts a soft shadow down and to the right into the
       cut, and a fine keyline runs round its inside, so it reads as a cut whatever the sky behind it is
       doing. The shadow is drawn once and kept; while the opening dives it simply fades. */
    const rest = Math.max(0, 1 - (zoom - 1) / 4);
    if (rest > 0 && this.cuts.length) {
      if (!this.edged) this.makeEdge(cutAll);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = rest;
      if (zoom === 1) g.drawImage(this.edge, 0, 0);
      else {
        /* the kept picture, scaled with the cuts */
        const ax2 = ax * this.dpr,
          ay2 = ay * this.dpr;
        g.setTransform(zoom, 0, 0, zoom, ax2 - ax2 * zoom, ay2 - ay2 * zoom);
        g.drawImage(this.edge, 0, 0);
      }
      g.globalAlpha = 1;
    }
    g.globalCompositeOperation = "source-over";
  }
}

/** An element's layout position inside an ancestor, in CSS pixels, ignoring every transform on the way. */
function within(el: HTMLElement, host: HTMLElement): { x: number; y: number } {
  let x = 0,
    y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== host) {
    x += n.offsetLeft;
    y += n.offsetTop;
    const up = n.offsetParent as HTMLElement | null;
    if (up && up !== host && !host.contains(up)) {
      /* the host is not an offset parent of its own content: fall back to the boxes on screen */
      const a = el.getBoundingClientRect(),
        h = host.getBoundingClientRect();
      return { x: a.left - h.left, y: a.top - h.top };
    }
    n = up;
  }
  return { x, y };
}

type CutAll = (c: CanvasRenderingContext2D, dx?: number, dy?: number) => void;

function setSpacing(c: CanvasRenderingContext2D, spacing: string) {
  const s = c as CanvasRenderingContext2D & { letterSpacing?: string };
  if ("letterSpacing" in s) s.letterSpacing = spacing;
}
