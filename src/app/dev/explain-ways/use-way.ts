"use client";
// What the student has done so far on the question, and the one line said now.
import { useState } from "react";
import { COVERS, LESSONS, PIECES, type On } from "./content";

export type Corner = "top" | "foot" | "side";
export type Move = "times" | "over";
export type Mood = "calm" | "determined" | "worried" | "happy";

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
  const [mood, setMood] = useState<Mood>("determined");
  const [cue, setCue] = useState("");

  const say = (text: string, face: Mood = "determined") => {
    setCue(text);
    setMood(face);
  };
  const next = (to: number, text: string, face: Mood = "determined") => {
    setStep(to);
    setMisses(0);
    say(text, face);
  };
  const begin = () =>
    next(
      1,
      on === "reading"
        ? "Tap the words that show each check was already fine."
        : "The height cuts the board in half. Tap the angle across from 9."
    );
  const skip = () => next(3, lesson.carry, "calm");

  const tapPiece = (i: number) => {
    const { check } = PIECES[i];
    if (step !== 1 || (check && found.includes(check))) return;
    if (!check) {
      setMisses((m) => m + 1);
      return say(
        misses >= 1
          ? "Look for the word “though”. It starts two of them."
          : "That is what happens. Look for why it wasn't needed.",
        "worried"
      );
    }
    const now = [...found, check];
    setFound(now);
    if (now.length === 3)
      return next(2, "Now test an answer against all three. Tap yours.", "happy");
    say(now.length === 1 ? "Yes. Two more like it." : "Yes. One more.");
  };

  const tapChoice = (letter: string) => {
    if (on === "reading" && step === 2) {
      if (tested.includes(letter)) return;
      setTested((t) => [...t, letter]);
      if (letter === "C") return next(3, lesson.carry, "happy");
      const n = COVERS[letter].length;
      return say(
        n ? `${letter} fits ${n} of the 3. Now tap C.` : `${letter} fits none of them.`,
        letter === "A" ? "determined" : "worried"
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
        "Across from \\(60^\\circ\\) is \\(\\sqrt{3}\\) times the short side. So what is the short side?",
        "happy"
      );
    setMisses((m) => m + 1);
    say(
      c === "foot"
        ? "That one is across from the slanted edge. Find the corner that 9 doesn't touch."
        : "That one is across from the short side. Find the corner that 9 doesn't touch.",
      "worried"
    );
  };

  const tapMove = (m: Move) => {
    if (step !== 2) return;
    setMove(m);
    if (m === "over") return next(3, lesson.carry, "happy");
    say("Too long. The corner isn't \\(60^\\circ\\) anymore. Try the other one.", "worried");
  };

  const full =
    step === 3
      ? 1
      : on === "reading"
        ? (found.length + (tested.length ? 0.5 : 0)) / 4
        : corner === "side"
          ? 0.5
          : 0;
  return {
    on,
    lesson,
    step,
    found,
    opened,
    tested,
    corner,
    move,
    mood,
    cue,
    full,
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
