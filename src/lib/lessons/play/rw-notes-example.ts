import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-notes-example-level",
    title: "One case, or a whole group",
    steps: [
      {
        do: "sort",
        say: "An **example** is one named case. A **generalization** speaks about a whole group.",
        ask: "Which one is each sentence?",
        bins: ["Generalization", "Example"],
        cards: [
          {
            text: "Many desert plants store water.",
            bin: 0,
            no: "Many desert plants: the sentence is about a group, and no plant is named.",
          },
          {
            text: "The saguaro cactus stores water in its stem.",
            bin: 1,
            no: "The saguaro is one plant with a name.",
          },
          {
            text: "The killdeer lays its eggs on bare gravel.",
            bin: 1,
            no: "The killdeer is one kind of bird with a name.",
          },
          {
            text: "Some birds nest on the ground.",
            bin: 0,
            no: "Some birds: the sentence is about a group, and no bird is named.",
          },
        ],
        why: "Many and some point to a group. A name points to one case.",
      },
      {
        do: "tap",
        say: "Read **the goal** before the notes. The goal says which kind of sentence you need.",
        ask: "Tap the words that say one case or a whole group.",
        text: "The student wants to provide / {an example} / of a desert plant / that stores water.",
        no: "Which words tell you how many plants the sentence should be about?",
        why: "An example: the right choice names one plant and shows that plant storing water.",
      },
    ],
  },
  {
    id: "rw-notes-example-example",
    title: "An example needs a name and a proof",
    steps: [
      {
        do: "choose",
        say: "Check two things: **a named case**, and the fact that makes the case an example.",
        ask: "The goal: provide an example of a desert plant that stores water.",
        options: [
          "Many desert plants store water for months.",
          "The saguaro, a desert cactus, stores water in its thick stem.",
          "The saguaro is a tall cactus that grows in Arizona.",
        ],
        right: 1,
        no: [
          "No plant is named. The sentence is a generalization.",
          null,
          "One plant is named, but the sentence never says that the saguaro stores water.",
        ],
        why: "The saguaro is the named case. The water in its stem is the proof.",
      },
      {
        do: "choose",
        say: "A goal can ask for an example of **how** someone does something.",
        ask: "The goal: give an example of how Ruiz mixes old and new tools in her quilts.",
        options: [
          "Ruiz mixes old and new tools in many quilts, including <i>Harbor</i>.",
          "Ruiz finished the quilt <i>Harbor</i> in 2019.",
          "Ruiz sewed <i>Harbor</i> by hand over a pattern she drew on a computer.",
        ],
        right: 2,
        no: [
          "The words of the goal come back, with a title added. Which tools does Ruiz mix?",
          "One quilt is named, but no tool is.",
          null,
        ],
        why: "A needle and a computer: the sentence shows the mix instead of only saying there is one.",
      },
    ],
  },
  {
    id: "rw-notes-example-generalization",
    title: "A generalization fits every note",
    steps: [
      {
        do: "choose",
        say: "The goal: make a **generalization** about how animals get through winter.",
        text: "Notes: Wood frogs freeze and thaw out in spring. Black bears sleep for months. Many monarch butterflies fly to Mexico.",
        options: [
          "Wood frogs freeze in winter and thaw out in spring.",
          "Black bears sleep for months, while many monarchs fly to Mexico.",
          "Animals get through the winter in very different ways.",
        ],
        right: 2,
        no: [
          "That sentence is about one animal.",
          "Two cases side by side are still two cases. Which sentence is about animals in general?",
          null,
        ],
        why: "Frozen frogs, sleeping bears and flying butterflies all fit under that one sentence.",
      },
      {
        do: "choose",
        say: "One note that goes **against** a generalization is enough to rule the generalization out.",
        ask: "Which generalization fits both notes?",
        text: "Notes: The garden at Reed School costs the school nothing. The garden at Hill School costs 2,000 dollars a year.",
        options: [
          "School gardens are always free.",
          "The cost of a school garden can vary widely.",
          "School gardens cost too much for most schools.",
        ],
        right: 1,
        no: [
          "The garden at Hill School is not free.",
          null,
          "The garden at Reed School costs nothing, and the notes say nothing about most schools.",
        ],
        why: "Nothing at one school, 2,000 dollars at the other: can vary fits both notes.",
      },
      {
        do: "tap",
        say: "Some goals say **make and support** a generalization. Then the sentence needs both.",
        ask: "Tap the part that supports the generalization.",
        text: "Some plants / feed on insects: / {the Venus flytrap, for example, snaps shut on flies.}",
        no: "The support is the named case. Which part names one plant?",
        why: "First the group, some plants. Then one named case that backs the group up.",
      },
    ],
  },
  {
    id: "rw-notes-example-claim",
    title: "Support a claim, or refute one",
    steps: [
      {
        do: "sort",
        say: "To **support** a claim, use a fact that fits. To **refute** a claim, use a fact against it.",
        ask: "The claim: most of the library's visitors are children. What would each fact do?",
        bins: ["Supports", "Refutes"],
        cards: [
          {
            text: "Of every 10 visitors, 7 are children.",
            bin: 0,
            no: "Seven of every ten is most of the visitors, just as the claim says.",
          },
          {
            text: "Adults make up 64 percent of the visitors.",
            bin: 1,
            no: "With 64 percent adults, children cannot be most of the visitors.",
          },
          {
            text: "Twice as many children as adults visit the library.",
            bin: 0,
            no: "Twice as many children means that most visitors were children.",
          },
        ],
        why: "The goal's verb, support or refute, decides which fact you need.",
      },
      {
        do: "choose",
        say: "To refute a claim, the sentence has to **meet the claim head on**.",
        ask: "The goal: refute the claim that most of the library's visitors are children.",
        options: [
          "Adults, not children, make up 64 percent of the library's visitors.",
          "The library holds a story hour for children every Saturday.",
          "Both children and adults visit the library.",
        ],
        right: 0,
        no: [
          null,
          "A story hour for children fits the claim. The goal is to refute the claim.",
          "Both groups come, but the sentence does not say which group is larger.",
        ],
        why: "Most of the visitors are adults, so most of the visitors cannot be children.",
      },
      {
        do: "choose",
        say: "When the goal asks for a **quotation**, the quoted words must back up the claim.",
        ask: "The goal: use a quotation to support the claim that Lund painted from memory.",
        options: [
          "Lund painted from memory for more than thirty years.",
          'Lund wrote, "I look for an hour, then I go home and paint."',
          'Lund wrote, "I buy my blue paint from a shop in Oslo."',
        ],
        right: 1,
        no: [
          "The claim is there, but no quotation is.",
          null,
          "Those are Lund's own words, but the words are about paint, not about memory.",
        ],
        why: "Look first, go home, then paint: Lund's own words describe painting from memory.",
      },
    ],
  },
];

export default parts;
