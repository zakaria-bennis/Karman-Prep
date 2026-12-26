import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-transitions-cause-and-sequence-time",
    title: "After is not because",
    steps: [
      {
        do: "sort",
        say: "Say **so** between the two sentences. Does it make sense?",
        ask: "Is the second one a result, or did it only come later?",
        bins: ["A result", "Only later"],
        cards: [
          {
            text: "The bridge fell. Drivers took the ferry.",
            bin: 0,
            no: "The bridge fell, so they took the ferry. It makes sense.",
          },
          {
            text: "She painted the door. She called her sister.",
            bin: 1,
            no: "The door did not make her call. It only came next.",
          },
          {
            text: "The oven broke. We ate cold soup.",
            bin: 0,
            no: "The oven broke, so the soup was cold. It makes sense.",
          },
          {
            text: "He closed the shop. He walked the dog.",
            bin: 1,
            no: "Closing the shop did not cause the walk. It only came next.",
          },
        ],
        why: "If so fits, use therefore or as a result. If not, use a time word.",
      },
      {
        do: "build",
        say: "Time words put events **in order**.",
        ask: "What comes first, next and last?",
        tiles: [
          "First, the clay is shaped.",
          "Next, it dries for a day.",
          "Finally, it goes into the fire.",
        ],
        use: 3,
        no: "Look at the first word of each one.",
        why: "First, next, finally. The words carry the order.",
      },
      {
        do: "fill",
        say: "**Previously** looks back in time.",
        text: "In 2020 the city opened a bus lane. [] buses had shared the road with cars.",
        tiles: ["Subsequently,", "Previously,", "Meanwhile,"],
        right: 1,
        no: [
          "Subsequently means later. Had shared is earlier than 2020.",
          null,
          "Meanwhile means at the same time. Had shared is earlier than 2020.",
        ],
        why: "Had shared points further back, so the word has to look back too.",
      },
    ],
  },
];

export default parts;
