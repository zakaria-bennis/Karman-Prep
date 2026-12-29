// Grammar 7: Transitions.
import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "g7-link",
    title: "Name the link before you read the choices",
    steps: [
      {
        do: "choose",
        say: "First ask how the second sentence **fits** the first.",
        ask: "What is the link here?",
        text: "The trail is steep. ______ hundreds of people climb it every day.",
        apart: true,
        options: ["It adds more", "It is the result", "It turns the other way"],
        right: 2,
        no: [
          "Steep, and yet crowded. That is not more of the same.",
          "A steep trail does not make crowds come.",
          null,
        ],
        why: "Steep makes you expect few people. Hundreds is a turn.",
      },
      {
        do: "sort",
        say: "Cover the transition and read the two sentences alone.",
        ask: "Does the second go the same way, or turn?",
        bins: ["Same way", "Turns"],
        cards: [
          {
            text: "The cafe is tiny. It seats only six.",
            bin: 0,
            no: "Only six seats is what tiny means.",
          },
          {
            text: "The cafe is tiny. It serves 400 people a day.",
            bin: 1,
            no: "Tiny makes you expect few people. 400 is a surprise.",
          },
          {
            text: "The paint looked dry. It came off on my sleeve.",
            bin: 1,
            no: "It looked dry, and it was not. That is a turn.",
          },
          {
            text: "Owls see well at night. They hear a mouse under snow.",
            bin: 0,
            no: "Two strong senses. The second adds to the first.",
          },
        ],
        why: "Once you know the link, most of the choices fall away.",
      },
    ],
  },
  {
    id: "g7-add",
    title: "Adding on: also, moreover, for example",
    steps: [
      {
        do: "fill",
        say: "One more point that goes the same way: **also, moreover, in addition**.",
        text: "The new bus is quieter. [] it uses half the fuel.",
        tiles: ["However,", "Moreover,", "Therefore,"],
        right: 1,
        no: [
          "Quieter and cheaper to run are both good news. Nothing turns.",
          null,
          "Being quiet does not make a bus use less fuel.",
        ],
        why: "One good thing, then another good thing.",
      },
      {
        do: "fill",
        say: "One case of what you just said: **for example, for instance**.",
        text: "Some birds make tools. [] crows bend wire into hooks.",
        tiles: ["In addition,", "Instead,", "For example,"],
        right: 2,
        no: [
          "Crows are some of those birds. This shows the point. It does not add a new one.",
          "Nothing took the place of anything.",
          null,
        ],
        why: "The first sentence says some birds do it. The second shows you one.",
      },
    ],
  },
  {
    id: "g7-cause",
    title: "Cause and effect: therefore, as a result",
    steps: [
      {
        do: "fill",
        say: "Did the first thing **make** the second happen?",
        text: "The river froze early. [] no boats left the harbor until spring.",
        tiles: ["Similarly,", "As a result,", "However,"],
        right: 1,
        no: [
          "Boats that stay in the harbor are not like a frozen river. The ice kept the boats in.",
          null,
          "Boats stuck in ice is just what you would expect. Nothing turns.",
        ],
        why: "The ice kept the boats in. Cause, then effect.",
      },
      {
        do: "build",
        say: "Cause first, then the link, then the effect.",
        ask: "Put them in order.",
        tiles: ["The well ran dry.", "As a result,", "the crop failed."],
        use: 3,
        no: "Which one made the other happen? That one goes first.",
        why: "No water, so no crop. The link points from the cause to the effect.",
      },
    ],
  },
  {
    id: "g7-turn",
    title: "Contrast: however, nevertheless, instead",
    steps: [
      {
        do: "fill",
        say: "The second goes **against** what you expect: **however, nevertheless**.",
        text: "The critics hated the film. [] it sold out for six weeks.",
        tiles: ["Therefore,", "Nevertheless,", "For instance,"],
        right: 1,
        no: [
          "Bad reviews do not make a film sell out.",
          null,
          "A film that sold out is not a case of critics hating it.",
        ],
        why: "Bad reviews, full seats. In spite of the first, the second.",
      },
      {
        do: "fill",
        say: "**Instead** means one thing took the place of another.",
        text: "The team did not fly to the final. [] they took a night train.",
        tiles: ["Instead,", "Likewise,", "For example,"],
        right: 0,
        no: [
          null,
          "Likewise means in the same way. Not flying and taking a train are not the same.",
          "A night train is not an example of not flying. It took the plane's place.",
        ],
        why: "Not the plane. The train took its place.",
      },
    ],
  },
];

export default parts;
