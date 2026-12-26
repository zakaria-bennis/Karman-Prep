import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-completing-an-argument-reason",
    title: "The blank is the reason",
    steps: [
      {
        do: "tap",
        say: "Read the words **just before the blank**. They say what the blank has to be.",
        ask: "Tap the word that asks for a reason.",
        text: "The town will keep its old wooden bridge open {because} ______",
        no: "Which word promises that a reason comes next?",
        why: "Because. The text has told you what the town will do, and the blank must say why.",
      },
      {
        do: "sort",
        say: "Some blanks hold a **conclusion**. The blanks in this lesson hold a **reason**.",
        ask: "What does each blank need?",
        bins: ["A reason", "A conclusion"],
        cards: [
          {
            text: "This is most likely because ______",
            bin: 0,
            no: "Because asks why, and the answer to why is a reason.",
          },
          {
            text: "This suggests that ______",
            bin: 1,
            no: "Suggests that asks what the facts add up to.",
          },
          {
            text: "The result should be doubted, given that ______",
            bin: 0,
            no: "Given that asks for the fact that makes the doubt fair.",
          },
          {
            text: "Therefore, the team decided that ______",
            bin: 1,
            no: "Therefore says that a conclusion comes next.",
          },
          {
            text: "The plan will work, since ______",
            bin: 0,
            no: "Since means because here, so a reason comes next.",
          },
        ],
        why: "Because, since and given that ask for a reason. The conclusion already stands before them.",
      },
    ],
  },
  {
    id: "rw-completing-an-argument-test",
    title: "Would the reason make the statement true?",
    steps: [
      {
        do: "choose",
        say: "Say the statement, then ask **why?** The right choice answers.",
        text: "Steel bridges are stronger than wooden ones. Even so, engineers say that the town's old wooden bridge is strong enough because ______",
        options: [
          "the old bridge does not need to be replaced.",
          "only walkers and bicycles use the old bridge.",
          "wooden bridges rot faster than steel bridges do.",
        ],
        right: 1,
        no: [
          "That says strong enough again in other words. Why is the bridge strong enough?",
          null,
          "Rot is a reason to worry about the wooden bridge, not to trust the bridge.",
        ],
        why: "Walkers and bicycles are light. That is why a wooden bridge can be strong enough.",
      },
      {
        do: "sort",
        say: "A reason has to make the statement **more likely**. A repeat or a side fact does not.",
        ask: "In dry summers, deer come down to the valley. Does each sentence explain why?",
        bins: ["Explains why", "Does not"],
        cards: [
          {
            text: "The streams in the hills dry up.",
            bin: 0,
            no: "With no water in the hills, the deer have to go somewhere else.",
          },
          {
            text: "Many deer are seen in the valley in dry summers.",
            bin: 1,
            no: "That repeats the statement in other words.",
          },
          {
            text: "The valley's river never runs dry.",
            bin: 0,
            no: "Water in the valley gives the deer a reason to come down.",
          },
          {
            text: "Deer grow a thicker coat in winter.",
            bin: 1,
            no: "True, but a winter coat has nothing to do with dry summers.",
          },
        ],
        why: "Dry hills and a wet valley explain the move. A repeat explains nothing.",
      },
      {
        do: "choose",
        say: "A fact can be true and still point **the other way**.",
        text: "Frost came early, but the orange growers lost almost no fruit because ______",
        options: [
          "frost can ruin an orange in a few hours.",
          "the frost came two weeks earlier than in most years.",
          "they had covered their trees the evening before.",
        ],
        right: 2,
        no: [
          "That explains why the growers might lose a lot of fruit. They lost almost none.",
          "The text already says early, and an early frost is no reason to lose less fruit.",
          null,
        ],
        why: "Covered trees explain why the frost did so little harm.",
      },
    ],
  },
  {
    id: "rw-completing-an-argument-gap",
    title: "Find the missing link",
    steps: [
      {
        do: "choose",
        say: "When two facts do not seem to fit, the reason **joins** them.",
        text: "Maple Street School has no gym. Its basketball team still practices indoors every day, since ______",
        options: [
          "basketball is usually played on an indoor court.",
          "the team has a game every Friday.",
          "the community center next door lends the team its court.",
        ],
        right: 2,
        no: [
          "That tells why the team needs a court, not how the team has one without a gym.",
          "Games are a reason to practice, but the text asks how the team practices indoors with no gym.",
          null,
        ],
        why: "No gym, but indoor practice: a borrowed court makes both facts true.",
      },
      {
        do: "choose",
        say: "**Given that** often points back to a fact in the text. Use that fact.",
        text: "A radio host asked nine riders about the new buses, and all nine liked them. The host's claim that the whole city likes the buses should be doubted, given that ______",
        options: [
          "nine people are too few to speak for a whole city.",
          "all nine riders liked the new buses.",
          "the city bought the new buses last May.",
        ],
        right: 0,
        no: [
          null,
          "Nine happy riders fit the host's claim. The blank needs a reason for doubt.",
          "The date of the purchase says nothing about what the city's people like.",
        ],
        why: "Doubt needs a weak spot, and the weak spot is the number nine.",
      },
      {
        do: "choose",
        say: "A blank can also hold what someone **must have assumed**.",
        text: "Tests showed that a cream softens leather. A shop owner then bought the cream for her canvas bags. She may have assumed that ______",
        options: [
          "canvas bags cost less than leather bags.",
          "the cream works on canvas as well as on leather.",
          "the cream softens leather.",
        ],
        right: 1,
        no: [
          "The price of the bags does not explain why she trusted the cream.",
          null,
          "The tests showed that, so she did not have to assume it. What about canvas?",
        ],
        why: "The tests were on leather, and her bags are canvas. The assumption joins the two.",
      },
    ],
  },
];

export default parts;
