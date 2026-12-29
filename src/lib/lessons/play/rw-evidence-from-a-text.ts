import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-evidence-from-a-text-parts",
    title: "Split the claim",
    steps: [
      {
        do: "choose",
        say: "A claim often says **two things**. The quotation has to prove both.",
        text: "Ines misses her old home even as she begins to enjoy her new one.",
        ask: "Which two things?",
        options: [
          "She misses home, and she likes the new place",
          "She moved, and she is unhappy",
          "She likes her old home and her family",
        ],
        right: 0,
        no: [
          null,
          "She begins to enjoy the new one. That is not unhappy.",
          "Her family is not in the claim.",
        ],
        why: "Misses the old. Enjoys the new. Half of it is not enough.",
      },
      {
        do: "sort",
        say: "Test each quotation against **both parts** of the claim.",
        text: "The claim: Ines misses her old home even as she begins to enjoy her new one.",
        ask: "Does the quotation prove both parts, or only one?",
        bins: ["Both", "Only one"],
        cards: [
          {
            text: "She laughed with her new friends, then went home and reread her grandmother's letters.",
            bin: 0,
            no: "New friends: she enjoys it. Old letters: she misses home.",
          },
          {
            text: "She loved the bright stalls of the new market.",
            bin: 1,
            no: "She enjoys the new place. Where is the old home?",
          },
          {
            text: "Each night she dreamed of the old street.",
            bin: 1,
            no: "She misses her old home. Where is the new one?",
          },
        ],
        why: "The one with laughing and letters proves both at once.",
      },
    ],
  },
  {
    id: "rw-evidence-from-a-text-who",
    title: "Right person, right feeling",
    steps: [
      {
        do: "choose",
        say: "Check **who** feels it.",
        text: "The claim: the captain is proud of her ship, and afraid for it.",
        ask: "Which quotation proves it?",
        options: [
          '"The best ship on the river," said the captain, and she checked the ropes a third time.',
          "The sailors were proud to serve on the finest ship on the river.",
          "The captain tied up the ship and went to sleep.",
        ],
        right: 0,
        no: [
          null,
          "The sailors are proud. The claim is about the captain.",
          "She is there, but she is neither proud nor afraid.",
        ],
        why: "The best ship: proud. Checking the ropes a third time: afraid.",
      },
      {
        do: "tap",
        say: "A quotation can show a feeling **without naming it**.",
        ask: "Tap the part that shows she is afraid.",
        text: '"The best ship on the river," / said the captain, / {and she checked the ropes a third time.}',
        no: "Which part does a worried person do?",
        why: "No one checks the ropes three times without a reason.",
      },
    ],
  },
  {
    id: "rw-evidence-from-a-text-one",
    title: "When the claim makes one exact point",
    steps: [
      {
        do: "choose",
        say: "Some claims make **one point**, not two. Say that point in a few words.",
        text: "In a travel book, the author claims that a traveler learns more from ordinary people than from famous sights.",
        ask: "What must a quotation show?",
        options: [
          "That people taught the author more than sights did",
          "That the famous sights were crowded",
          "That the author met many people",
        ],
        right: 0,
        no: [
          null,
          "Crowded sights are not in the claim.",
          "Meeting people is not enough. The claim says the author learned more from them.",
        ],
        why: "More from people than from sights. A quotation has to show that comparison.",
      },
      {
        do: "choose",
        say: "A quotation can be on the topic and still **miss the point**.",
        text: "The claim: a traveler learns more from ordinary people than from famous sights.",
        ask: "Which quotation proves the claim?",
        options: [
          '"The great cathedral drew a crowd at every hour."',
          '"The bakers of the city rise long before the sun."',
          '"An hour in a baker\'s kitchen taught me more of the city than a week among its monuments."',
        ],
        right: 2,
        no: [
          "That is a famous sight, but nothing was learned.",
          "Those are ordinary people, but the author does not say what they taught.",
          null,
        ],
        why: "The kitchen taught more than the monuments did. That is the whole claim.",
      },
    ],
  },
];

export default parts;
