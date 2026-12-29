import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-responding-across-texts-but",
    title: "Find the but",
    steps: [
      {
        do: "tap",
        say: "These questions give you two texts. In Text 2, the main point often comes **after a turn**.",
        ask: "This is Text 2. Tap the author's main point.",
        text: "Online classes work well for students who manage their time. / {Many, however, fall behind when no teacher checks in.}",
        no: "Which one could the author use against someone who only praises online classes?",
        why: "However. That is the author's own point, and the answer will come from it.",
      },
      {
        do: "choose",
        say: "Expect **yes, but** more often than a flat no.",
        text: "**Text 1:** Online classes will soon make classrooms unnecessary. **Text 2:** Online classes work well for students who manage their time. Many, however, fall behind when no teacher checks in.",
        ask: "What would the author of Text 2 say to Text 1?",
        options: [
          "Yes, classrooms will be gone soon.",
          "Online classes are worthless.",
          "They help some, but many students need a teacher.",
        ],
        right: 2,
        no: [
          "Many students fall behind online. This author would not agree.",
          "Too far. The author says they work well for some.",
          null,
        ],
        why: "Some of it is right, but it forgets the students who need a teacher.",
      },
    ],
  },
  {
    id: "rw-responding-across-texts-stance",
    title: "Answer the claim that was made",
    steps: [
      {
        do: "choose",
        say: "First find the **exact claim** you have to answer.",
        text: "**Text 1:** A survey found that people who drink coffee every day tend to live longer. So coffee must help people live longer.",
        ask: "Which part would a careful reader question?",
        options: ["That coffee drinkers live longer", "That coffee is the reason"],
        right: 1,
        no: ["That is what the survey found. The trouble starts with so.", null],
        why: "The survey found a link. The must help is only a guess.",
      },
      {
        do: "choose",
        say: "Now answer it **in the second author's own way**.",
        text: "**Text 2:** Two things can go together without one causing the other. Coffee drinkers may also exercise more.",
        ask: "How would this author answer that coffee is the reason?",
        options: [
          "Coffee is bad for you.",
          "The survey was a lie.",
          "Other habits may explain it.",
        ],
        right: 2,
        no: [
          "Text 2 never says that.",
          "Text 2 does not doubt the survey, only what people make of it.",
          null,
        ],
        why: "They may also exercise more. That is the author's own reason.",
      },
    ],
  },
];

export default parts;
