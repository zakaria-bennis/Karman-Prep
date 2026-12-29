import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-transitions-cause-and-sequence-time",
    title: "After is not because",
    steps: [
      {
        do: "sort",
        say: "Put **because** in front of the first sentence. Do the two make sense together?",
        ask: "Is the second one a result, or did it only come later?",
        bins: ["A result", "Only later"],
        cards: [
          {
            text: "The bridge fell. Drivers took the ferry.",
            bin: 0,
            no: "Because the bridge fell, drivers took the ferry. That makes sense.",
          },
          {
            text: "She painted the door. She called her sister.",
            bin: 1,
            no: "Because she painted the door, she called her sister? The call only came next.",
          },
          {
            text: "The oven broke. We ate cold soup.",
            bin: 0,
            no: "Because the oven broke, we ate cold soup. That makes sense.",
          },
          {
            text: "He closed the shop. He walked the dog.",
            bin: 1,
            no: "Because he closed the shop, he walked the dog? The walk only came next.",
          },
        ],
        why: "If because makes no sense, cross out therefore, as a result and every word like them.",
      },
      {
        do: "sort",
        say: "Some result words are less common.",
        ask: "Which of these words mean **for that reason**?",
        bins: ["For that reason", "Something else"],
        cards: [
          { text: "thus", bin: 0, no: "Thus means therefore." },
          { text: "likewise", bin: 1, no: "Likewise points at a case that is alike." },
          { text: "hence", bin: 0, no: "Hence means therefore." },
          { text: "accordingly", bin: 0, no: "Accordingly means for that reason." },
          { text: "still", bin: 1, no: "Still turns the other way, in spite of the first." },
        ],
        why: "Thus, hence, accordingly and consequently all give a result, like therefore.",
      },
      {
        do: "fill",
        say: "**In turn** shows the next result in a chain.",
        text: "Spring rain fills the lake. [] the full lake feeds the river.",
        tiles: ["However,", "For example,", "In turn,"],
        right: 2,
        no: [
          "Nothing turns. One thing leads to the next.",
          "Feeding the river is not a case of rain filling the lake.",
          null,
        ],
        why: "Rain, then lake, then river. Each one leads to the next.",
      },
    ],
  },
  {
    id: "rw-transitions-cause-and-sequence-purpose",
    title: "Purpose: to that end",
    steps: [
      {
        do: "tap",
        say: "**To that end** needs a **goal** in the sentence before.",
        ask: "Tap the sentence that gives a goal.",
        text: "The river is forty miles long. / {The club wants the river clean again.} / The club has ninety members.",
        no: "A goal is something people want and do not have yet. Which sentence says what someone wants?",
        why: "Wants shows the goal: a clean river.",
      },
      {
        do: "fill",
        say: "After the goal comes the step someone takes to reach the goal.",
        text: "The club wants the river clean again. [] members pull trash from the water every week.",
        tiles: ["Even so,", "To that end,", "Likewise,"],
        right: 1,
        no: [
          "Pulling out trash is just what you would expect. Nothing turns.",
          null,
          "Pulling out trash is not a second goal like the first. The members pull out trash to reach the goal.",
        ],
        why: "Why do the members pull out trash? To get a clean river.",
      },
    ],
  },
  {
    id: "rw-transitions-cause-and-sequence-method",
    title: "Method: in doing so",
    steps: [
      {
        do: "fill",
        say: "**In doing so** points back at an action. The rest tells what the action does.",
        text: "Bees carry pollen from flower to flower. [] they help the plants make seeds.",
        tiles: ["In doing so,", "In contrast,", "Previously,"],
        right: 0,
        no: [
          null,
          "Carrying pollen and helping plants go together. Nothing turns.",
          "Previously means earlier. The bees help the plants by carrying the pollen, not before.",
        ],
        why: "How do bees help the plants? By carrying the pollen.",
      },
      {
        do: "sort",
        say: "A goal takes **to that end**. An action takes **in doing so**.",
        ask: "Which one links the two sentences?",
        bins: ["To that end", "In doing so"],
        cards: [
          {
            text: "The school wants quieter halls. The school put down carpet.",
            bin: 0,
            no: "Wants quieter halls is a goal. The carpet is the step toward the goal.",
          },
          {
            text: "She copied out every recipe. She learned to cook.",
            bin: 1,
            no: "Copying is an action. By copying, she learned to cook.",
          },
          {
            text: "The city hopes to save water. The city is fixing old pipes.",
            bin: 0,
            no: "Hopes to save water is a goal. Fixing the pipes is the step toward the goal.",
          },
          {
            text: "He walked to work all year. He saved 300 dollars.",
            bin: 1,
            no: "Walking is an action. By walking, he saved the money.",
          },
        ],
        why: "Look at the first sentence. Someone wants something: a goal. Someone does something: an action.",
      },
    ],
  },
];

export default parts;
