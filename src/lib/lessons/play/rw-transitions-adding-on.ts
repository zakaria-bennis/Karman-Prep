import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-transitions-adding-on-kinds",
    title: "More ways to go the same way",
    steps: [
      {
        do: "fill",
        say: "**Similarly** points at a second case that is like the first.",
        text: "Ants leave a trail of scent for others to follow. [] bees dance to show the way to food.",
        tiles: ["For example,", "Similarly,", "In other words,"],
        right: 1,
        no: [
          "Bees are not a kind of ant, so they are no example.",
          null,
          "The dance of the bees is a second case, not the scent trail said again.",
        ],
        why: "Two animals, one habit: each shows the others where to go.",
      },
      {
        do: "fill",
        say: "**In other words** says the same idea again.",
        text: "The two results never differed by more than a hair. [] they were almost the same.",
        tiles: ["In other words,", "For instance,", "Likewise,"],
        right: 0,
        no: [
          null,
          "Almost the same is not one case of the idea. Those words are the whole idea again.",
          "Likewise points at a second case. Almost the same is the first idea, said again.",
        ],
        why: "Never differed by more than a hair, almost the same. One idea, said twice.",
      },
      {
        do: "fill",
        say: "**Specifically** gives the exact details of what was just said.",
        text: "The new rule changes how the pool is used. [] children may swim only before noon.",
        tiles: ["Specifically,", "Similarly,", "However,"],
        right: 0,
        no: [
          null,
          "The hours are not a second rule. They are what the new rule says.",
          "Nothing turns. The hours are part of the change.",
        ],
        why: "How is the pool used now? The second sentence tells you exactly.",
      },
      {
        do: "fill",
        say: "**Indeed** and **in fact** back up the same point, or make the point stronger.",
        text: "The tower is hard to miss. [] sailors can see the light from thirty miles away.",
        tiles: ["Likewise,", "However,", "Indeed,"],
        right: 2,
        no: [
          "The sailors are not a second tower. They prove how hard the tower is to miss.",
          "A tower that is hard to miss should be seen from far away. Nothing turns.",
          null,
        ],
        why: "Thirty miles is proof of the point the writer just made.",
      },
      {
        do: "choose",
        say: "If two choices mean the **same thing**, neither can be the one right answer.",
        ask: "Which two cancel each other out?",
        options: ["Moreover and Furthermore", "Moreover and Therefore", "Instead and Finally"],
        right: 0,
        no: [
          null,
          "Moreover adds. Therefore gives a result.",
          "Instead swaps one thing for another. Finally comes last.",
        ],
        why: "Both mean one more point. Cross them both out and look at what is left.",
      },
    ],
  },
  {
    id: "rw-transitions-adding-on-time",
    title: "Order in time: then, previously, meanwhile",
    steps: [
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
      {
        do: "fill",
        say: "**Meanwhile** puts two events at the same time.",
        text: "The divers stayed under for an hour. [] their friends on the boat watched the clock.",
        tiles: ["Meanwhile,", "Previously,", "In other words,"],
        right: 0,
        no: [
          null,
          "Previously means earlier. The friends watched the clock while the divers were under.",
          "Watching a clock is not the dive said again. The friends did something else.",
        ],
        why: "One hour, two places. The dive and the waiting happen together.",
      },
    ],
  },
  {
    id: "rw-transitions-adding-on-place",
    title: "Where, how often, and a comment",
    steps: [
      {
        do: "fill",
        say: "**There** points back at a place the text just named.",
        text: "The train stops in a small desert town. [] passengers buy fresh figs beside the tracks.",
        tiles: ["Elsewhere,", "There,", "Similarly,"],
        right: 1,
        no: [
          "Elsewhere means in another place. The passengers are in the town where the train stops.",
          null,
          "Buying figs is not like a train that stops. The figs are sold where the train stops.",
        ],
        why: "Where do the passengers buy figs? In the desert town.",
      },
      {
        do: "fill",
        say: "**Sometimes**, **often** and **usually** tell how many times.",
        text: "The night bus is almost empty in winter. [] the driver has only one passenger.",
        tiles: ["Sometimes,", "Afterward,", "Similarly,"],
        right: 0,
        no: [
          null,
          "Afterward needs two events in order. One passenger is part of the empty winter bus.",
          "Similarly needs a second case, such as another bus. Both sentences are about the same bus.",
        ],
        why: "How often is there only one passenger? Sometimes.",
      },
      {
        do: "fill",
        say: "**Fittingly** is the writer's comment: the second fact suits the first.",
        text: "The baker was born on the first day of spring. [] her shop is named Blossom.",
        tiles: ["Previously,", "In other words,", "Fittingly,"],
        right: 2,
        no: [
          "Previously means earlier. The shop got a name long after the baker was born.",
          "The name of a shop is not the baker's birthday said again.",
          null,
        ],
        why: "Blossom is a good name for the shop of someone born in spring.",
      },
    ],
  },
];

export default parts;
