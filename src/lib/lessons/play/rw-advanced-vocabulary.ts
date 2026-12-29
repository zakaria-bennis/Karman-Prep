import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-advanced-vocabulary-charge",
    title: "Good word or bad word?",
    steps: [
      {
        do: "choose",
        say: "Before the choices, ask: is the blank **good** or **bad**?",
        text: "She failed for years, refused to give up, and finally succeeded. Her friends admired her ______.",
        apart: true,
        options: ["Good", "Bad"],
        right: 0,
        no: [null, "Her friends admired it. People admire good things."],
        why: "They admired it, so it is a good word. Every bad word is already out.",
      },
      {
        do: "sort",
        say: "You often know if a word is good or bad, even when you cannot define it.",
        bins: ["Good", "Bad"],
        cards: [
          { text: "tenacity", bin: 0, no: "Tenacity is holding on and not giving up." },
          { text: "apathy", bin: 1, no: "Apathy is not caring at all." },
          { text: "diligent", bin: 0, no: "Diligent means careful and hard at work." },
          { text: "obstinate", bin: 1, no: "Obstinate means stubborn, in an annoying way." },
          { text: "dubious", bin: 1, no: "Dubious means hard to believe." },
        ],
        why: "Good or bad is often enough to cross out two choices.",
      },
    ],
  },
  {
    id: "rw-advanced-vocabulary-cross",
    title: "Charge, then cross out",
    steps: [
      {
        do: "choose",
        say: "Cross out what you know does not fit. **Keep what is left**, even if you do not know it.",
        text: "Her friends admired her ______.",
        ask: "Obstinacy is stubbornness, and apathy is not caring. Which one is left?",
        options: ["obstinacy", "apathy", "tenacity"],
        right: 2,
        no: [
          "Stubborn is a complaint, and her friends admired her.",
          "Apathy is not caring at all. Friends do not admire that.",
          null,
        ],
        why: "Tenacity: holding on and not letting go.",
      },
      {
        do: "tap",
        say: "Another one. First find the **clue**.",
        text: "The claim that the vase was 3,000 years old / {rested on one faded label of unknown origin.} / Most experts considered the claim ______.",
        no: "Which piece tells you whether to trust the claim?",
        why: "One faded label, and no one knows where it came from. Not much to trust.",
      },
      {
        do: "fill",
        say: "So the word means **hard to believe**.",
        text: "Most experts considered the claim [].",
        tiles: ["irrefutable", "dubious", "venerable"],
        right: 1,
        no: [
          "Irrefutable means no one can prove it wrong. The experts did not trust it.",
          null,
          "Venerable means old and respected. It fits a vase, not a weak claim.",
        ],
        why: "Dubious: full of doubt. The longest or oldest word is not always the one.",
      },
    ],
  },
];

export default parts;
