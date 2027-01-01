"use client";

// ============================================================
// MathText — lightweight renderer for $…$, $$…$$ and source \(…\)
// KaTeX math inside a plain text string. Preserves line breaks.
// Use for short bodies (question text, choice labels, one-liner prompts).
//
// Also renders fill-in-the-blank markers — runs of 2+ underscores in
// the source text become a single continuous underline at the baseline
// instead of the dashed-looking sequence of `_` glyphs most fonts
// produce. SAT R&W and Conventions questions rely on this.
//
// Prose (never math) shows hyphen runs as one em dash and blank-position
// hyphen runs as blanks (dash-blank-display.ts), "- " list lines as bullets
// and space-split compounds joined (hyphen-spacing-display.ts).
// ============================================================

import { Fragment, useContext, useMemo, useRef, type ReactNode } from "react";
import { CalculatorSourceAction } from "@/components/calculator/CalculatorSourceAction";
import katex from "katex";
import "katex/dist/katex.min.css";
import "./equation-line.css";
import { cn } from "@/lib/utils";
import { EquationLine } from "./EquationLine";
import { useFittedMath } from "./use-fitted-math";
import { signedBars, stretchParens } from "./stretch-parens";
import { parseSourceUnderlining } from "./source-underlining";
import { readablePowers, wholeParens, withSource, withThinSigns } from "@/lib/quiz/tidy-math";
import { keptPieces, printedMarks, UNIT_AFTER } from "@/lib/quiz/printed-marks";
import { parseSourceItalics } from "./source-italics";
import { splitMathText, type MathSegment } from "./math-segments";
import { MathFractions } from "./math-fractions-context";
import { mathLetters, proseLetters } from "./prose-letters";
import { BlankFillContext } from "./blank-fill";
import { blankSegments } from "./dash-blank-display";
import { displayLineHyphens, joinAfterMath } from "./hyphen-spacing-display";
import { unwrapMathProse } from "@/lib/quiz/stem-layout";

interface Props {
  text: string;
  calculator?: boolean;
  className?: string;
  blockClassName?: string;
  /** Math stems/choices only: display narrowly specified reviewed serialized math. */
  serializedFunctionLines?: boolean;
  /** Math stems only: an equation alone on its line is centered and larger (equation-lines.ts),
   *  and a sentence broken mid-line is joined (unwrapMathProse). */
  equationLines?: boolean;
  /** When true, also treat the literal word "blank" (alone or wrapped
   *  in `_` / `-` chars) as a fill-in-the-blank marker. Default false
   *  — the word "blank" is a perfectly normal English word in question
   *  stems and answer choices, so we only enable this on passages,
   *  where authors use it as a placeholder. */
  treatBlankWord?: boolean;
  /** A table cell: its column is made as wide as its longest word, so no word is ever broken. */
  wholeWords?: boolean;
}

/** The letters a math question's own math uses; null in reading, where a letter is only a letter. */
type Letters = ReadonlySet<string> | null;

/** A math question's plain variables in the math's own italic letter (prose-letters.ts). */
function withLetters(text: string, letters: Letters): ReactNode {
  const pieces = letters ? proseLetters(text, letters) : [text];
  if (pieces.length === 1) return text;
  return pieces.map((piece, i) =>
    i % 2 ? (
      <span key={i} className="math-letter">
        {piece}
      </span>
    ) : (
      piece
    )
  );
}

/** Words as they are printed, with what must stay together kept on one line. Whatever this file holds on one
 *  line carries data-nowrap, which the quiz's stylesheets ask for: asking for the style itself slows every
 *  animation on the page (src/app/has-style.test.ts). */
function printed(text: string, letters: Letters = null): ReactNode {
  const pieces = keptPieces(printedMarks(text));
  if (pieces.length === 1) return withLetters(pieces[0], letters);
  return pieces.map((piece, i) =>
    i % 2 ? (
      <span key={i} data-nowrap="" style={{ whiteSpace: "nowrap" }}>
        {withLetters(piece, letters)}
      </span>
    ) : (
      <Fragment key={i}>{withLetters(piece, letters)}</Fragment>
    )
  );
}

/** Fill-in-the-blank markers (patterns in dash-blank-display.ts):
 *    Underscores:       `__`, `_____`, `_ _ _`   (universal — always replaced)
 *    Composite marker:  `_____blank`, `______ blank` (one blank, not visible prose)
 *    Hyphen blank:      ` ------ ` (5+ hyphens with space or edge on both sides)
 *    Word "blank":      `blank`, `_blank_`,
 *                       `-blank-`, `__blank__`  (passage-only — opt-in)
 *
 *  Lookarounds keep "blanket", "unblanked" and "var_name" untouched; URLs and
 *  `code` keep their underscores.
 *
 *  Each marker becomes one fixed-width continuous underline at the baseline.
 *  Width is uniform — what matters is that the blank reads as one clean line,
 *  not a string of dashes or the literal word. Text between blanks gets the
 *  dash display (hyphen runs as "—"). */
function renderTextWithBlanks(
  text: string,
  segKey: number,
  treatBlankWord: boolean,
  letters: Letters
): ReactNode {
  const segments = blankSegments(text, treatBlankWord);
  if (segments.length === 1 && !segments[0].isBlank) return printed(segments[0].value, letters); // hot path
  return (
    <>
      {segments.map((s, i) => {
        const key = `${segKey}-${i}`;
        if (s.isBlank) {
          // right after a word, with no space of its own
          return (
            <Blank
              key={key}
              close={/[\p{L}\p{N}.,;:!?)”’]$/u.test(segments[i - 1]?.value ?? " ")}
              next={/^[\p{L}\p{N}]/u.test(segments[i + 1]?.value ?? "")}
            />
          );
        }
        if (!s.value) return null;
        const after = segments[i - 1]?.isBlank && s.value.startsWith(" ");
        return (
          <Fragment key={key}>
            {after && <SpaceAfterBlank />}
            {printed(after ? s.value.slice(1) : s.value, letters)}
          </Fragment>
        );
      })}
    </>
  );
}

/** The space after a blank. After an answer that ends with a dash it has no width: the other dash of the pair has
 *  no space, either. It stays in the text, so that a student's highlights stay on the words they were put on. */
function SpaceAfterBlank() {
  const fill = useContext(BlankFillContext);
  return fill?.text.endsWith("—") ? <span style={{ fontSize: 0 }}> </span> : " ";
}

/** One blank: a clean line, or the words an explanation puts there. */
function Blank({ close, next }: { close: boolean; next: boolean }) {
  const fill = useContext(BlankFillContext);
  if (fill)
    return (
      <>
        {close && " "}
        <span
          data-blank-fill={fill.tone}
          data-nowrap={fill.text.length < 13 ? "" : undefined}
          style={{
            borderBottom: "2px solid currentColor",
            // a little of the text's own ink, so that a word on light glass is dark enough to read
            color: `color-mix(in srgb, var(--quiz-${fill.tone === "good" ? "correct" : "wrong"}) 80%, var(--quiz-text))`,
            fontWeight: 700,
            // the line under it ends with the last word of each line
            whiteSpace: fill.text.length < 13 ? "nowrap" : "normal",
          }}
        >
          {fill.text
            .split(/(?:<i>|\[\[i\]\])(.*?)(?:<\/i>|\[\[\/i\]\])/)
            .map((piece, i) =>
              i % 2 ? (
                <i key={i}>{printed(piece)}</i>
              ) : (
                <Fragment key={i}>{printed(piece)}</Fragment>
              )
            )}
        </span>
        {next && " "}
      </>
    );
  return (
    <span
      aria-label="blank"
      role="img"
      data-blank=""
      style={{
        display: "inline-block",
        width: "4em",
        borderBottom: "0.12em solid currentColor",
        verticalAlign: "baseline",
        margin: "0 0.2em",
      }}
    />
  );
}

/** Punctuation that closes a sentence or clause right after a piece of math, or the hyphen that joins a word
 *  to it ("x-coordinate"): it stays with it, and so does a unit ("8 cm"). */
function trailingMark(text: string): string {
  const unit = UNIT_AFTER.exec(text)?.[0] ?? "";
  return unit + (/^(?:[?.,;:!)\]%”’'"]+|-[a-z]+)/.exec(text.slice(unit.length))?.[0] ?? "");
}

/** The words between two pieces of math, shared out: what stays with the math before (`mark`), what goes with
 *  the math after (`lead`), and the rest. Each character goes to one of them only. With the math after goes a
 *  bracket or quotation mark that opens, and, before a single letter that ends its sentence, the word it
 *  belongs to, so that the last line never holds only "x?". */
function sharedWords(segs: MathSegment[], i: number): { mark: string; body: string; lead: string } {
  const s = segs[i];
  if (s?.kind !== "text") return { mark: "", body: "", lead: "" };
  const afterMath = segs[i - 1]?.kind === "inline";
  const text = afterMath ? joinAfterMath(s.value) : s.value;
  const mark = afterMath ? trailingMark(text) : "";
  const rest = text.slice(mark.length);
  const [math, end] = [segs[i + 1], segs[i + 2]];
  if (math?.kind !== "inline") return { mark, body: rest, lead: "" };
  const last = /^[a-z]$/i.test(math.latex) && (end?.kind !== "text" || /^\s*[?.!]/.test(end.value));
  const lead =
    (last && /(?<![^\s])[^\s_]{1,14} [([“‘]*$/.exec(rest)?.[0]) ||
    (/[([“‘]*$/.exec(rest)?.[0] ?? "");
  return { mark, body: rest.slice(0, rest.length - lead.length), lead };
}

function renderKaTeX(latex: string, displayMode: boolean): string {
  try {
    const spaced = signedBars(stretchParens(latex));
    // what is changed for the eye stays out of the hidden source
    return withSource(
      withThinSigns(
        katex.renderToString(readablePowers(displayMode ? spaced : wholeParens(spaced)), {
          throwOnError: false,
          displayMode,
          output: "htmlAndMathml",
        })
      ),
      spaced
    );
  } catch {
    const escaped = latex.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    return displayMode ? `<pre>${escaped}</pre>` : escaped;
  }
}

export default function MathText({
  text,
  className = "",
  blockClassName = "",
  treatBlankWord = false,
  serializedFunctionLines = false,
  equationLines = false,
  calculator = false,
  wholeWords = false,
}: Props) {
  // Both the drawing and the calculator's keys split the text as it is shown, after the
  // line-start hyphen pass, so the k-th drawn piece of math is the k-th keyed one.
  // A math stem first has the sentences its source broke mid-line joined (stem-layout.ts), on
  // every screen that draws one: the quiz, the review, the Mistake Log.
  const shown = useMemo(
    () =>
      displayLineHyphens(equationLines ? unwrapMathProse(text) : text)
        // a dash stays with the underlined word before it (printed-marks.ts cannot see past the tag)
        .replace(/(?<=\S(?:<\/u>|\[\[\/u\]\]))(?=[—–])/g, "\u2060"),
    [text, equationLines]
  );
  const fractions = useContext(MathFractions) || serializedFunctionLines;
  const runs = useMemo(
    () =>
      parseSourceUnderlining(shown).map((run, index, sourceRuns) => ({
        ...run,
        italicRuns: parseSourceItalics(run.text).map((italicRun, italicIndex, italicRuns) => ({
          ...italicRun,
          segments: splitMathText(
            italicRun.text,
            serializedFunctionLines,
            italicIndex === 0
              ? index === 0 || sourceRuns[index - 1].text.endsWith("\n")
              : italicRuns[italicIndex - 1].text.endsWith("\n"),
            italicIndex === italicRuns.length - 1
              ? index === sourceRuns.length - 1 || sourceRuns[index + 1].text.startsWith("\n")
              : italicRuns[italicIndex + 1].text.startsWith("\n"),
            equationLines,
            serializedFunctionLines,
            fractions
          ),
        })),
      })),
    [shown, serializedFunctionLines, equationLines, fractions]
  );
  const letters = useMemo(
    () =>
      fractions
        ? mathLetters(
            runs.flatMap((run) =>
              run.italicRuns.flatMap((it) =>
                it.segments.flatMap((seg) => (seg.kind === "text" ? [] : [seg.latex]))
              )
            )
          )
        : null,
    [runs, fractions]
  );
  // Transfer (14): the k-th rendered math segment maps to the k-th non-text segment of the
  // whole-text split, the key classifyStem uses (TR-6). A source marker inside a math delimiter
  // pair can shift later ordinals; the wrapper's run-shift guard then renders nothing.
  const stem = useMemo(
    () => ({ text: shown, serializedFunctionLines }),
    [shown, serializedFunctionLines]
  );
  const mathKeys = useMemo(
    () =>
      calculator
        ? splitMathText(shown, serializedFunctionLines, true, true, equationLines).flatMap(
            (s, i) => (s.kind === "text" ? [] : [i])
          )
        : [],
    [calculator, shown, serializedFunctionLines, equationLines]
  );
  const root = useRef<HTMLSpanElement>(null);
  useFittedMath(root, shown);
  let mathOrdinal = 0;
  const sourceAction = (latex: string) => (
    <CalculatorSourceAction latex={latex} segmentIndex={mathKeys[mathOrdinal++]} stem={stem} />
  );

  function renderSegments(segs: MathSegment[]) {
    return segs.map((s, i) => {
      if (s.kind === "text") {
        return (
          <span key={i}>
            {renderTextWithBlanks(sharedWords(segs, i).body, i, treatBlankWord, letters)}
          </span>
        );
      }
      if (s.kind === "inline") {
        // Baseline alignment + inheriting color/size keeps the
        // math inline with prose. The CSS override on .katex in
        // globals.css does the heavy lifting here. The punctuation right after the math
        // ("... of x?") is kept on its line, never left alone on the next (founder, 2026-12-20).
        const open = printedMarks(sharedWords(segs, i - 1).lead);
        const { mark } = sharedWords(segs, i + 1);
        const drawn = s.latex.replace(/\\[a-zA-Z]+/g, "x").replace(/[{}^_]/g, "").length;
        const math = (
          <span
            className={cn(
              s.sourceFunction ? "source-function-math align-baseline" : "align-baseline",
              // An italic f or j leans its tail back into the word before it (equation-line.css).
              /^\s*[fj](?![a-z])/.test(s.latex) && "math-lead-tail"
            )}
            // an explanation never breaks a short piece of math in two (panel.module.css)
            data-short={drawn <= 24 || undefined}
            dangerouslySetInnerHTML={{ __html: renderKaTeX(s.latex, false) }}
          />
        );
        // a long unit after a sum goes on under it: held together, "2 · 2 · 2 = 8 cubic centimeters" ran past
        // the edge of the panel
        const parts = /^(\s)(\p{L}.*)$/u.exec(mark);
        if (parts && drawn + mark.length > 24)
          return (
            <Fragment key={i}>
              {open ? (
                <span data-nowrap="" style={{ whiteSpace: "nowrap" }}>
                  {open}
                  {math}
                </span>
              ) : (
                math
              )}{" "}
              <span data-nowrap="" style={{ whiteSpace: "nowrap" }}>
                {parts[2]}
              </span>
              {calculator && sourceAction(s.latex)}
            </Fragment>
          );
        // a long formula may break at its signs; held whole, it pushed the panel past the edge of a phone. The mark
        // after it stands in room that the formula keeps for it (equation-line.css), so it is never left alone
        if (drawn > 24 && /^[.,;:?!]?$/.test(mark))
          return (
            <Fragment key={i}>
              {open}
              <span data-marked={mark ? "" : undefined}>{math}</span>
              {mark && <span data-mark="">{mark}</span>}
              {calculator && sourceAction(s.latex)}
            </Fragment>
          );
        return (
          <Fragment key={i}>
            {(mark || open) && s.latex.length <= 60 ? (
              <span
                data-nowrap=""
                // a number and its unit go on the next line together, and break only where a whole line is too
                // short for them (the largest text on a phone)
                style={
                  /^\s\p{L}/u.test(mark)
                    ? { display: "inline-block", maxWidth: "100%" }
                    : { whiteSpace: "nowrap" }
                }
              >
                {open}
                {math}
                {mark}
              </span>
            ) : (
              <>
                {open}
                {math}
                {mark}
              </>
            )}
            {calculator && sourceAction(s.latex)}
          </Fragment>
        );
      }
      return (
        // An equation on its own line (equation-line.css): centered, a size up, the calculator
        // button in the room kept at its right, so it sits beside the equation.
        <Fragment key={i}>
          <EquationLine
            className={`math-equation-line block ${blockClassName}`}
            html={renderKaTeX(s.latex, true)}
          />
          {calculator && sourceAction(s.latex)}
        </Fragment>
      );
    });
  }

  function renderSourceRun(run: (typeof runs)[number]) {
    return run.italicRuns.map((italicRun, index) =>
      italicRun.italic ? (
        // the font has no italics of its own, so the last letter leans into the space after it
        <i
          key={index}
          style={{
            fontStyle: "italic",
            marginInlineEnd: /^\s/.test(run.italicRuns[index + 1]?.text ?? "")
              ? "0.1em"
              : undefined,
          }}
        >
          {renderSegments(italicRun.segments)}
        </i>
      ) : (
        <Fragment key={index}>{renderSegments(italicRun.segments)}</Fragment>
      )
    );
  }

  // A full-size fraction in the line (math-fractions.ts): every line of this text is spaced for
  // it, so lines keep an even gap and never touch it (equation-line.css).
  const tall = runs.some((run) =>
    run.italicRuns.some((it) =>
      it.segments.some((seg) => seg.kind === "inline" && seg.latex.includes("\\dfrac"))
    )
  );
  // overflow-wrap: anywhere lets an unbroken run (a long URL, "transportation/warehousing",
  // "9(4n)+8n+3(15)=100") wrap inside a narrow choice or column instead of running past it.
  return (
    <span
      ref={root}
      className={tall ? `${className} math-fraction-lines` : className}
      style={{ whiteSpace: "pre-wrap", overflowWrap: wholeWords ? "normal" : "anywhere" }}
    >
      {runs.map((run, index) =>
        run.underlined ? (
          <Fragment key={index}>
            <span className="sr-only">Start of underlined text. </span>
            <u
              // the space that a line ends on is not underlined
              style={{
                textUnderlineOffset: "0.16em",
                textDecorationThickness: "0.075em",
                whiteSpace: "pre-line",
              }}
            >
              {renderSourceRun(run)}
            </u>
            <span className="sr-only"> End of underlined text.</span>
          </Fragment>
        ) : (
          // the space after underlined words ends its line: kept, it pushed the next line to the right
          <span
            key={index}
            style={runs[index - 1]?.underlined ? { whiteSpace: "pre-line" } : undefined}
          >
            {renderSourceRun(run)}
          </span>
        )
      )}
    </span>
  );
}
