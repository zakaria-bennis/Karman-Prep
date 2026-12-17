// A power typed with a caret in a figure's own words ("y = x^2" on a graph's label, "n^3" in a
// table heading) is shown raised ("y = x²"), so an exponent looks like an exponent. A drawn
// figure's labels are plain SVG text and are never typeset, so the caret would otherwise print.
// Only what is shown changes, never what is stored. Text set in LaTeX ($...$ or \(...\), which a
// table cell typesets) is left to the typesetter, and so is a function's own `latex`.
//
// No Zod and no engine import: this runs on student screens before the figure engine loads.

const UP: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "-": "⁻",
  "−": "⁻",
};

/** "x^2", "x^{10}" and "2^-1" with the power raised; text holding LaTeX is returned as it is. */
export function raiseCarets(text: string): string {
  if (/[\\$]/.test(text)) return text;
  return text.replace(/\^(?:\{([-−]?\d+)\}|([-−]?\d+))/g, (_, braced?: string, bare?: string) =>
    [...(braced ?? bare ?? "")].map((c) => UP[c]).join("")
  );
}

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose =>
  v !== null && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown) => (typeof v === "string" ? raiseCarets(v) : v);
const texts = (v: unknown) => (Array.isArray(v) ? v.map(text) : v);

/** The keys of `source` named in `keys` that it actually has, each passed through `change`. */
function changed(source: Loose, keys: readonly string[], change: (v: unknown) => unknown): Loose {
  const out: Loose = {};
  for (const key of keys) if (key in source) out[key] = change(source[key]);
  return out;
}

function onePart(part: unknown): unknown {
  if (!isObject(part) || part.kind !== "table") return part;
  return {
    ...part,
    ...changed(part, ["header"], texts),
    ...changed(part, ["note"], text),
    ...changed(part, ["rows"], (rows) => (Array.isArray(rows) ? rows.map(texts) : rows)),
    ...changed(part, ["groups"], (groups) =>
      Array.isArray(groups)
        ? groups.map((g) => (isObject(g) ? { ...g, ...changed(g, ["label"], text) } : g))
        : groups
    ),
  };
}

function oneFigure(spec: unknown): unknown {
  if (!isObject(spec)) return spec;
  return {
    ...spec,
    ...changed(spec, ["title", "caption"], text),
    ...changed(spec, ["labels"], (labels) =>
      Array.isArray(labels)
        ? labels.map((l) => (isObject(l) ? { ...l, ...changed(l, ["text"], text) } : l))
        : labels
    ),
    ...changed(spec, ["parts"], (parts) => (Array.isArray(parts) ? parts.map(onePart) : parts)),
    ...changed(spec, ["frame"], (frame) =>
      isObject(frame)
        ? {
            ...frame,
            ...changed(frame, ["xLabel", "yLabel", "xTitle", "yTitle"], text),
            ...changed(frame, ["categories"], texts),
          }
        : frame
    ),
  };
}

/**
 * A stored figure (one FigureSpec or a list, unvalidated) with every caret power in its shown
 * words raised: titles, captions, labels, axis words, categories and table cells. Anything that
 * is not a figure comes back as it was, for the engine's own validation to refuse.
 */
export function withRaisedPowers(stored: unknown): unknown {
  return Array.isArray(stored) ? stored.map(oneFigure) : oneFigure(stored);
}
