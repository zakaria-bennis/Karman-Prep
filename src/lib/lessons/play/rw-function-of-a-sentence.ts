import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-function-of-a-sentence-does",
    title: "Job, not content",
    steps: [
      {
        do: "sort",
        say: "The question asks what a sentence **does**, not what it says.",
        ask: "Does each one name a job, or just repeat the text?",
        bins: ["A job", "Just repeats"],
        cards: [
          {
            text: "It gives an example of the claim before it.",
            bin: 0,
            no: "Giving an example is a job.",
          },
          {
            text: "It says that panels work only in sunlight.",
            bin: 1,
            no: "That is what it says. What does it do there?",
          },
          { text: "It introduces a problem.", bin: 0, no: "Introducing a problem is a job." },
          {
            text: "It states that the store closed in May.",
            bin: 1,
            no: "That is what it says. What does it do there?",
          },
        ],
        why: "A choice that only repeats the sentence is true, and wrong.",
      },
      {
        do: "tap",
        say: "Read what comes **right after** the underlined sentence. The next words often give the job away.",
        ask: "Tap the words that tell you what the underlined sentence was.",
        text: "Solar panels are far cheaper now. / <u>But they work only while the sun shines.</u> / {To solve this problem,} / many homes add batteries.",
        no: "Which words look back at the underlined sentence and give it a name?",
        why: "This problem. So the underlined sentence introduced a problem.",
      },
    ],
  },
  {
    id: "rw-function-of-a-sentence-target",
    title: "The right job, for the right thing",
    steps: [
      {
        do: "choose",
        say: "Name the job **and** what it is for.",
        text: "Solar panels are far cheaper now. <u>But they work only while the sun shines.</u> To solve this problem, many homes add batteries.",
        options: [
          "It gives a drawback that the next sentence answers.",
          "It explains why panels are cheaper.",
          "It says panels work only in sunlight.",
        ],
        right: 0,
        no: [
          null,
          "Explaining is a job, but it says nothing about the price.",
          "True, but that is what it says and not what it does.",
        ],
        why: "A drawback, and then the batteries that solve it.",
      },
      {
        do: "choose",
        say: "In a story, it works the same way.",
        text: "Grandpa Luis rarely spoke of his years at sea. <u>But when a storm came, he named every cloud.</u> On those nights, Ana felt she hardly knew him.",
        options: [
          "It lists the kinds of clouds he knew.",
          "It shows an exception to his silence.",
          "It explains why he left the sea.",
        ],
        right: 1,
        no: [
          "That is only what it mentions. What does it do?",
          null,
          "The text never says why he left.",
        ],
        why: "He rarely spoke, but then he did. The but marks the exception.",
      },
    ],
  },
];

export default parts;
