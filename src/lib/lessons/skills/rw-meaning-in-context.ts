import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "rw-meaning-in-context",
  spot: "The question asks what a word most nearly means as it is used in the text. The word is usually common, such as hold, check or run. Sometimes the text uses a less common sense, and sometimes the everyday one.",
  rules: ["The first meaning you think of is often the trap", "Swap it back in and reread"],
  figure: {
    kind: "passage",
    text: "The coach asked the team to <u>observe</u> the new warm-up rule before every game, and for the rest of the season no one skipped a single stretch.",
    marks: [
      { find: "observe", tone: "warm", note: "Here: follow, not watch" },
      { find: "no one skipped a single stretch", tone: "green", note: "The clue" },
    ],
  },
  strategy: {
    name: "Swap in your word",
    steps: [
      "Cover the choices. Read the sentence and the one before it.",
      "Replace the word with your own word that fits here.",
      "Try each choice in the sentence, and keep the one that keeps the meaning and the tone.",
    ],
  },
  tries: [
    {
      text: "As used in the text, what does the word press most nearly mean?",
      passage:
        "The coach's plan was simple: the team would <u>press</u> the other side from the first whistle, crowding their players so they never had time to pass.",
      choices: ["iron", "push hard against", "print", "flatten"],
      right: 1,
      why: "The team crowds the other players so they have no time to pass, so press means push hard against them. Iron and flatten are common meanings of press that do not fit a game, the **Dictionary trap**.",
      twin: {
        text: "As used in the text, what does the word carry most nearly mean?",
        passage:
          "The mayor's plan to build a new park did not <u>carry</u> at the town meeting: only twelve of the forty members voted for it.",
        choices: ["lift", "bring along", "win approval", "transport"],
        right: 2,
        why: "Only twelve of forty members voted for the plan, so it did not carry means it did not win approval. Lift and transport are everyday meanings of carry that do not fit a vote, the **Dictionary trap**.",
      },
    },
    {
      text: "As used in the text, what does the word tame most nearly mean?",
      passage:
        "Critics called the band's new album <u>tame</u>. After two loud, wild records, this one sticks to soft songs that never take a risk.",
      choices: ["obedient", "unadventurous", "friendly", "wild"],
      right: 1,
      why: "The critics compare the album with two wild records and say it never takes a risk, so tame means unadventurous. Obedient is a common meaning of tame for animals, the **Dictionary trap**, and friendly is too warm for a complaint, the **Tone mismatch** trap.",
      twin: {
        text: "As used in the text, what does the word thin most nearly mean?",
        passage:
          "The chef admitted that the soup was a bit <u>thin</u>: it tasted mostly of water, with only a hint of the vegetables.",
        choices: ["slender", "narrow", "watery", "delicate"],
        right: 2,
        why: "The soup tastes mostly of water, so thin means watery. Slender and narrow describe shapes, the **Dictionary trap**, and delicate sounds like praise, the **Tone mismatch** trap.",
      },
    },
    {
      text: "As used in the text, what does the word kept most nearly mean?",
      passage:
        "All evening the old clock <u>kept</u> its slow time in the hall, and Ada counted every beat until the window turned gray.",
      choices: ["hid", "owned", "maintained", "saved"],
      right: 2,
      why: "A clock that keeps time goes on beating at a steady pace, and Ada counts every beat, so kept means maintained. Owned and saved are everyday meanings of kept that do not fit the time of a clock, the **Dictionary trap**.",
      twin: {
        text: "As used in the text, what does the word ran most nearly mean?",
        passage:
          "The path <u>ran</u> down through the orchard to the sea, and Nell followed the path each morning, as her grandfather had done all his life.",
        choices: ["hurried", "extended", "managed", "escaped"],
        right: 1,
        why: "A path does not move. The path goes from the orchard to the sea, so ran means extended. Hurried and managed are everyday meanings of ran that do not fit a path, the **Dictionary trap**.",
      },
    },
  ],
  traps: [
    {
      name: "Dictionary trap",
      text: "The choice is the word's most common meaning, or another real meaning, but not the one used here. If it came to mind before you read the sentence, test it twice.",
    },
    {
      name: "Tone mismatch",
      text: "The idea is right but the feeling is off: too strong, too casual or too emotional, such as disastrous where the text says a little flat.",
    },
  ],
  quiz: [
    {
      passage:
        "Most visitors found the speaker's lecture <u>dry</u>. She read from her notes in a flat voice for an hour, with no pictures, no stories and no jokes to break up the facts.",
      text: "As used in the text, what does the word dry most nearly mean?",
      choices: ["without water", "unbearable", "dull", "quietly funny"],
      right: 2,
      why: "Swap in your own word: a flat voice and no stories or jokes make the lecture boring. Dull keeps that meaning and the mild tone. Without water is the most common meaning of dry, the dictionary trap. Quietly funny is another real meaning, as in a dry joke, but the text says there were no jokes. Unbearable is a tone mismatch: visitors found the lecture dull, not torture.",
      subject: "reading",
    },
    {
      passage:
        "The museum's new exhibit of early maps opened last week to large crowds. It will <u>run</u> through the end of March, after which the maps return to the library that lent them.",
      text: "A student must say what the word run most nearly means here. What should the student do first?",
      choices: [
        "Cover the choices and put in a word of their own, such as last, in place of run.",
        "Pick the choice closest to move quickly on foot, the main meaning of run.",
        "Read only the word run and skip the sentence around it.",
        "Find the choice that best matches the topic of museums.",
      ],
      right: 0,
      why: "Start by covering the choices and putting in your own word. The exhibit opened last week and ends in March, so run means last or continue. Jumping to move quickly on foot is the dictionary trap: it is the meaning everyone thinks of first, and it is wrong here. Reading only the word skips the clue in the sentence. A choice that matches museums can still mean the wrong thing.",
      subject: "reading",
    },
    {
      passage:
        "When the new manager arrived, she spent her first month asking questions and learning how the team worked. Only then did she <u>address</u> the problems in the shipping department, starting with its slow delivery times.",
      text: "A student said address means give a speech to. Why is that wrong?",
      choices: [
        "It has the wrong tone: give a speech to is far too casual for this text.",
        "It is too weak: here address means fix every problem completely.",
        "It is not wrong: managers often give speeches about problems.",
        "It is a real meaning of address, but here she deals with the problems rather than speaks to them.",
      ],
      right: 3,
      why: "Swap in your own word: after learning how the team worked, she began to deal with the problems, starting with slow deliveries. Give a speech to is a real meaning of address, as in addressing a crowd, but you cannot give a speech to a problem. That is the dictionary trap. The issue is meaning, not tone, so too casual misses it. Address does not mean fix completely. What managers often do is outside the text.",
      subject: "reading",
    },
    {
      text: "Which question asks for the sense a familiar word has in one particular sentence?",
      choices: [
        "Which choice completes the text with the most logical and precise word or phrase?",
        "As used in the text, what does the word bright most nearly mean?",
        "Which choice best describes the function of the underlined sentence in the text as a whole?",
        "Which choice completes the text with the most logical transition?",
      ],
      right: 1,
      why: "A question about what a word most nearly means as it is used in the text asks for one sense of a familiar word, so you swap in your own word and match. A precise word question has a blank to fill, not a word already in the text to define. A function question asks what a whole sentence does in the text. A transition question asks how two ideas link.",
      subject: "reading",
    },
    {
      passage:
        "Mara had walked past the old bakery every morning for years without a second look. But on the day it closed for good, she stopped at the window, and the empty shelves <u>struck</u> her with a sadness she had not expected.",
      text: "As used in the text, what does the word struck most nearly mean?",
      choices: ["hit with force", "occurred to", "filled", "attacked"],
      right: 2,
      why: "Swap in your own word: the empty shelves suddenly gave her a sadness, so struck means filled. Hit with force is the most common meaning of struck, the dictionary trap: the shelves did not touch her. Occurred to is another real meaning, as when an idea strikes you, but a sadness is a feeling, not a thought. Attacked is a tone mismatch, far too violent for a quiet moment at a window.",
      subject: "reading",
    },
  ],
};

export default lesson;
