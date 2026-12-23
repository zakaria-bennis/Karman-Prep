"use client";
// What the student has done so far on the question, and the one line said now.
import { useState } from "react";
import { COVERS, LESSONS, PIECES, type On } from "./content";

export type Corner = "top" | "foot" | "side";
export type Move = "times" | "over";

export function useWay(on: On) {
  const lesson = LESSONS[on];
  // 0 the answer, 1 and 2 the hands-on steps, 3 done
  const [step, setStep] = useState(0);
  const [found, setFound] = useState<string[]>([]);
  const [opened, setOpened] = useState<string[]>([]);
  const [tested, setTested] = useState<string[]>([]);
  const [misses, setMisses] = useState(0);
  const [corner, setCorner] = useState<Corner | null>(null);
  const [move, setMove] = useState<Move | null>(null);
  const [cue, setCue] = useState("");

  const next = (to: number, text = "") => {
    setStep(to);
    setMisses(0);
    setCue(text);
  };
  const begin = () =>
    next(
      1,
      on === "reading"
        ? "Tap the words that show each thing she checks had already been taken care of."
        : "The height cuts the triangle in half. Tap the angle that's across from the side labeled 9."
    );
  const skip = () => next(3);

  const tapPiece = (i: number) => {
    const { check } = PIECES[i];
    if (step !== 1 || (check && found.includes(check))) return;
    if (!check) {
      setMisses((m) => m + 1);
      return setCue(
        misses >= 1
          ? "Try looking for the word “though”, because it starts two of the three."
          : "That tells you what happens. Look for the part that says it was already taken care of."
      );
    }
    const now = [...found, check];
    setFound(now);
    if (now.length === 3)
      return next(
        2,
        "You found all three. Now tap your answer to see how many of them it explains."
      );
    setCue(
      now.length === 1
        ? "That's one of them, and there are two more to find."
        : "That's two of them, so there's just one more to find."
    );
  };

  const tapChoice = (letter: string) => {
    if (on === "reading" && step === 2) {
      if (tested.includes(letter)) return;
      setTested((t) => [...t, letter]);
      if (letter === "C") return next(3);
      const n = COVERS[letter].length;
      return setCue(
        n
          ? `Choice ${letter} only explains ${n} of the 3. Now tap C to see how it compares.`
          : `Choice ${letter} doesn't explain any of them. Try another one.`
      );
    }
    setOpened((o) => (o.includes(letter) ? o.filter((x) => x !== letter) : [...o, letter]));
  };

  const tapCorner = (c: Corner) => {
    if (step !== 1) return;
    setCorner(c);
    if (c === "side")
      return next(
        2,
        "That's right, 9 is across from \\(60^\\circ\\), so it's \\(\\sqrt{3}\\) times the short side. How would you get the short side from 9?"
      );
    setMisses((m) => m + 1);
    setCue(
      c === "foot"
        ? "That angle is across from the slanted side. Look for the corner that the 9 doesn't touch."
        : "That angle is across from the short side. Look for the corner that the 9 doesn't touch."
    );
  };

  const tapMove = (m: Move) => {
    if (step !== 2) return;
    setMove(m);
    if (m === "over") return next(3);
    setCue(
      "That makes the short side too long, and the corner isn't \\(60^\\circ\\) anymore. Try dividing instead."
    );
  };

  return {
    on,
    lesson,
    step,
    /** The solution is up on the question: before the hands-on part, and after it. */
    solved: step === 0 || step === 3,
    found,
    opened,
    tested,
    corner,
    move,
    cue,
    begin,
    skip,
    tapPiece,
    tapChoice,
    tapCorner,
    tapMove,
    /** After two wrong tries, one right place shows itself. */
    help: misses >= 2,
  };
}
export type Way = ReturnType<typeof useWay>;
