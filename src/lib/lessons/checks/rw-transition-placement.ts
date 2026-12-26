import type { LessonChecks } from "./types";

// Solved blind by a second reader, who saw the questions without the answers.
const checks: LessonChecks = {
  quiz: [
    // the animals turn against the empty look
    { text: "noon; however," },
    // the semicolon after however keeps the word in the sentence about last Saturday
    { index: 3 },
    // "The two drummers met in an empty warehouse" is one sentence
    { text: "drummers, however," },
    // simple steps turn against a recipe that looks difficult
    { text: "simple, though. Even" },
    // "though the ground stays dry" opens a clause: though means although, after the colon
    { text: "rain: though" },
  ],
  // solved blind: [question, twin]
  tries: [
    [{ text: "kind, though;" }, { text: "disagreed, however;" }],
    [{ text: "music; however," }, { text: "elephants; however," }],
    [{ text: "bakery, however," }, { text: "dolphin, for example," }],
  ],
};

export default checks;
