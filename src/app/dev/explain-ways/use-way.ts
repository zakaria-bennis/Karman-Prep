"use client";
// What the student has done so far, the same in all three versions. `cue` is the one line said now;
// `log` is everything said, for the version that is a conversation.
import { useCallback, useState } from "react";
import { COVERS, LESSONS, PIECES, type On } from "./content";

export type Line = { who: "tutor" | "you"; text: string };
export type Corner = "top" | "foot" | "side";
export type Move = "times" | "over";

const OPEN: Record<On, string> = {
  reading: "She checks three things. Tap the words that show each one was already fine.",
  math: "The height cuts the board in half. Tap the angle that 9 is across from.",
};

export function useWay(on: On) {
  const lesson = LESSONS[on];
  const [step, setStep] = useState(0);
  const [found, setFound] = useState<string[]>([]);
  const [opened, setOpened] = useState<string[]>([]);
  const [tested, setTested] = useState<string[]>([]);
  const [misses, setMisses] = useState(0);
  const [corner, setCorner] = useState<Corner | null>(null);
  const [move, setMove] = useState<Move | null>(null);
  const [cue, setCue] = useState(OPEN[on]);
  const [log, setLog] = useState<Line[]>([
    { who: "tutor", text: `${lesson.answer} ${lesson.notYours}` },
    { who: "tutor", text: lesson.why },
  ]);

  const say = useCallback((text: string, you?: string) => {
    setCue(text);
    setLog((l) => [
      ...l,
      ...(you ? [{ who: "you" as const, text: you }] : []),
      { who: "tutor", text },
    ]);
  }, []);

  const begin = () => {
    setStep(1);
    say(OPEN[on], lesson.invite);
  };
  const skip = () => {
    setStep(3);
    say(lesson.carry, "Skip");
  };
  const finish = (text: string, you: string) => {
    setStep(3);
    say(`${text} ${lesson.carry}`, you);
  };

  const tapPiece = (i: number) => {
    const { check, text } = PIECES[i];
    if (step !== 1 || (check && found.includes(check))) return;
    if (!check) {
      setMisses((m) => m + 1);
      return say(
        misses >= 1
          ? "Look for the word “though”. It comes right before two of them."
          : "That is what happens. Look for the words that say it was already fine.",
        text.length > 44 ? `${text.slice(0, 42)}…` : text
      );
    }
    const now = [...found, check];
    setFound(now);
    if (now.length < 3)
      return say(now.length === 1 ? "Yes. Two more like it." : "Yes. One more.", text);
    setStep(2);
    setMisses(0);
    say("That's all three. Now tap an answer to test it against them. Try yours first.", text);
  };

  const tapChoice = (letter: string) => {
    if (on === "reading" && step === 2) {
      if (tested.includes(letter)) return;
      setTested((t) => [...t, letter]);
      const n = COVERS[letter].length;
      if (letter === "C") return finish("C covers all three.", "C");
      return say(
        n
          ? `${letter} fits ${n} of the 3. The right answer has to fit them all.`
          : `${letter} fits none of them.`,
        letter
      );
    }
    const open = opened.includes(letter);
    setOpened((o) => (open ? o.filter((x) => x !== letter) : [...o, letter]));
    if (!open)
      setLog((l) => [
        ...l,
        { who: "you", text: `Why not ${letter}?` },
        { who: "tutor", text: lesson.inChoice[letter] },
      ]);
  };

  const tapCorner = (c: Corner) => {
    if (step !== 1) return;
    setCorner(c);
    const name = { top: "30°", foot: "90°", side: "60°" }[c];
    if (c !== "side") {
      setMisses((m) => m + 1);
      return say(
        c === "foot"
          ? "The right angle is across from the slanted edge. Follow the 9 to the corner it doesn't touch."
          : "30° is across from the short piece at the bottom. Follow the 9 to the corner it doesn't touch.",
        name
      );
    }
    setStep(2);
    setMisses(0);
    say(
      "Yes. Across from 60° is \\(\\sqrt{3}\\) times the short side. So how do you get the short side from 9?",
      name
    );
  };

  const tapMove = (m: Move) => {
    if (step !== 2 || move === "over") return;
    setMove(m);
    if (m === "times")
      return say(
        "That was your answer. The short side comes out longer than the height, and the corner is no longer 60°. Try the other one.",
        "\\(9 \\cdot \\sqrt{3}\\)"
      );
    finish(
      "It fits. Double it for a full edge, then three edges: \\(18\\sqrt{3}\\).",
      "\\(9 \\div \\sqrt{3}\\)"
    );
  };

  return {
    on,
    lesson,
    step,
    found,
    opened,
    tested,
    misses,
    corner,
    move,
    cue,
    log,
    begin,
    skip,
    tapPiece,
    tapChoice,
    tapCorner,
    tapMove,
    /** One of the three is shown after two wrong tries. */
    help: misses >= 2,
    post: (l: Line) => setLog((all) => [...all, l]),
  };
}
export type Way = ReturnType<typeof useWay>;
