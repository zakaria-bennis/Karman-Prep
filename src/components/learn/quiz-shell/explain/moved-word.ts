// A transition placed by its punctuation (founder, 2026-12-25): between a comma and a period, semicolon or
// colon it closes its own sentence, so it glides to the front of that sentence, where its meaning is read;
// between two commas it is an extra, so it leaves the text. Only how the words are drawn changes: every letter
// of the question stays in its place in the page, so a student's highlights stay on their words.
import styles from "./marks.module.css";

type Cut = { span: HTMLSpanElement; undo(): void };

/** Sets some letters of a text apart; `undo` puts the text back, unless the page has written a new one. */
function cut(node: Text, from: number, to: number): Cut {
  const whole = node.data;
  const span = node.ownerDocument.createElement("span");
  const piece = node.splitText(from);
  const rest = piece.splitText(to - from);
  rest.before(span);
  span.append(piece);
  return {
    span,
    undo() {
      if (node.data === whole.slice(0, from)) node.data = whole;
      span.remove();
      rest.remove();
    },
  };
}

/** The word in the filled blank with the mark before it, and also the mark after it when it leaves the text. */
function inBlank(
  pane: Element,
  word: string,
  both: boolean
): { cut: Cut; lead: number; before: Text } | null {
  const blank = pane.querySelector("[data-blank-fill]");
  if (!blank) return null;
  const walker = blank.ownerDocument.createTreeWalker(blank, NodeFilter.SHOW_TEXT);
  const safe = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const find = new RegExp(`(,?\\s*)\\b${safe}\\b${both ? ",?" : ""}`, "i");
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const m = find.exec(n.data);
    if (!m) continue;
    // where the blank begins with the word, the passage keeps its space, and the one after the word goes
    const first = both && !m[1].includes(",") && !n.data.slice(0, m.index).trim();
    let end = m.index + m[0].length;
    if (first) end += /^\s*/.exec(n.data.slice(end))![0].length;
    return { cut: cut(n, m.index, end), lead: m[1].length, before: n };
  }
  return null;
}

/** The comma before the word where the passage prints it, right before the blank; `space`: the space after it
 *  goes, too, because a mark follows. */
function beforeBlank(pane: Element, space: boolean): Cut[] {
  const blank = pane.querySelector("[data-blank-fill]")!;
  const walker = blank.ownerDocument.createTreeWalker(
    blank.closest("p") ?? pane,
    NodeFilter.SHOW_TEXT
  );
  let last: Text | null = null;
  for (let n = walker.nextNode() as Text | null; n && !blank.contains(n); )
    [last, n] = [n, walker.nextNode() as Text | null];
  const m = last && /,([\u201d\u2019"]*)(\s*)$/.exec(last.data);
  if (!last || !m) return [];
  if (!m[1] && space) return [cut(last, m.index, last.length)];
  const comma = cut(last, m.index, m.index + 1);
  if (!space) return [comma];
  const rest = comma.span.nextSibling as Text;
  return [comma, cut(rest, m[1].length, rest.length)];
}

const FLIGHT = 1300;
const GAP = 420;
const SMOOTH = "cubic-bezier(0.16, 1, 0.3, 1)";

export function moveWord(
  pane: HTMLElement,
  layer: HTMLElement,
  /** `to` is where its sentence starts; without it the word leaves the text. `lower`: the sentence's old first
   *  letter is no longer the first. `comma`: the comma after the word stays when the word leaves. */
  { word, to, lower, comma }: { word: string; to?: Range; lower?: boolean; comma?: boolean },
  { reduced, moved }: { reduced: boolean; moved(): void }
): () => void {
  const undo: (() => void)[] = [];
  const running: Animation[] = [];
  let frame = 0;
  let timer = 0;
  let copy: HTMLElement | null = null;

  /** The lights go with the words while the lines close up. */
  const follow = (until: number) => {
    moved();
    if (performance.now() < until) frame = requestAnimationFrame(() => follow(until));
  };
  const play = (el: HTMLElement, frames: Keyframe[], ms: number, easing = SMOOTH) => {
    const a = el.animate(frames, { duration: ms, easing, fill: "both" });
    running.push(a);
    return a;
  };

  const go = () => {
    const found = inBlank(pane, word, !to && !comma);
    if (!found) return;
    const { span: old } = found.cut;
    undo.push(found.cut.undo);
    // the comma of a closing sentence stands inside a quotation mark: it goes with the word all the same
    const shut = to ? /,(?=[\u201d\u2019"]\s*$)/.exec(found.before.data) : null;
    const commas = shut
      ? [cut(found.before, shut.index, shut.index + 1)]
      : found.cut.span.textContent!.startsWith(",") || found.before.data.trim()
        ? []
        : beforeBlank(pane, !!to || !!comma);
    commas.forEach((c) => undo.push(c.undo));
    const leaving = [old, ...commas.map((c) => c.span)];
    // what has no width may not break a line either: a period would stand alone at the start of the next
    const unbroken = () =>
      leaving.forEach((s) => {
        s.style.whiteSpace = "nowrap";
        s.dataset.nowrap = "";
      });
    const letters = old.ownerDocument.createRange();
    const text = old.firstChild as Text;
    letters.setStart(text, found.lead);
    letters.setEnd(text, text.length);
    // a phrase broken over two lines leaves from its first line
    const from = letters.getClientRects?.()[0];
    const look = getComputedStyle(old);
    const tone = old.closest<HTMLElement>("[data-blank-fill]")?.dataset.blankFill ?? "good";

    let front: HTMLElement | null = null;
    if (to) {
      const start = to.startContainer as Text;
      const first = cut(start, to.startOffset, to.startOffset + 1);
      if (lower) first.span.style.textTransform = "lowercase";
      front = old.ownerDocument.createElement("span");
      front.className = styles.front;
      front.dataset.front = `${word[0].toUpperCase()}${word.slice(1)},`;
      front.dataset.tone = tone;
      first.span.before(front);
      undo.push(() => {
        front?.remove();
        first.undo();
      });
    }
    if (reduced || !from || !old.animate) {
      unbroken();
      leaving.forEach((s) => (s.style.fontSize = "0"));
      moved();
      return;
    }

    const closing: Keyframe[] = [
      { fontSize: look.fontSize, opacity: 0 },
      { fontSize: "0px", opacity: 0 },
    ];
    if (!front) {
      // an extra lifts out of the line and is gone, and the line closes
      play(old, [{ opacity: 1 }, { opacity: 0 }], 420).onfinish = () => {
        unbroken();
        leaving.forEach((s) => play(s, closing, GAP));
        follow(performance.now() + GAP + 60);
      };
      return;
    }
    // where it will stand is known before it leaves; then its room opens as it comes
    unbroken();
    old.style.fontSize = "0";
    const end = front.getBoundingClientRect();
    old.style.fontSize = "";
    const o = layer.getBoundingClientRect();
    copy = old.ownerDocument.createElement("span");
    copy.className = styles.flying;
    copy.textContent = word;
    copy.dataset.tone = tone;
    Object.assign(copy.style, {
      // one by one: the shorthand is empty where the page sets one of the font's finer parts
      fontFamily: look.fontFamily,
      fontSize: look.fontSize,
      fontWeight: look.fontWeight,
      letterSpacing: look.letterSpacing,
      left: `${from.left - o.left}px`,
      top: `${from.top - o.top}px`,
      height: `${from.height}px`,
      lineHeight: `${from.height}px`,
    });
    layer.append(copy);
    // the whole phrase stays inside the page
    from.x = Math.min(from.x, Math.max(o.left, o.right - copy.offsetWidth));
    copy.style.left = `${from.left - o.left}px`;
    const [dx, dy] = [end.left - from.left, end.top - from.top];
    // over the lines in a low arc, so that the eye can follow the one word
    const rise = Math.min(-26, dy / 2 - 26);
    const path = Array.from({ length: 21 }, (_, i) => {
      const t = i / 20;
      const y = 2 * t * (1 - t) * (rise * 2) + t * t * dy;
      return { transform: `translate(${dx * t}px, ${y}px)` };
    });
    leaving.forEach((s) => play(s, closing, GAP));
    play(front, [{ fontSize: "0px" }, { fontSize: look.fontSize }], GAP);
    const letter = play(
      front,
      [{ opacity: 0 }, { opacity: 0, offset: 0.9 }, { opacity: 1 }],
      FLIGHT + 120,
      "linear"
    );
    play(copy, path, FLIGHT, "cubic-bezier(0.5, 0, 0.15, 1)");
    letter.onfinish = () => {
      copy?.remove();
      copy = null;
      moved();
    };
    follow(performance.now() + GAP + 60);
  };

  // first the choice is seen as it is printed, with its marks
  if (reduced) go();
  else timer = window.setTimeout(go, 1100);
  return () => {
    window.clearTimeout(timer);
    cancelAnimationFrame(frame);
    running.forEach((a) => a.cancel());
    copy?.remove();
    undo.reverse().forEach((f) => f());
  };
}
