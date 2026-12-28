import type { Lesson } from "../types";

const ASK = "Which choice most logically completes the text?";

const lesson: Lesson = {
  id: "rw-completing-an-argument",
  spot: "A short text ends in a blank right after because, since, given that or may have assumed that, and the question asks which choice most logically completes the text.",
  rules: [
    "Because, since, given that = a reason",
    "The conclusion is already in the text",
    "The reason must make the conclusion likely",
  ],
  figure: {
    kind: "passage",
    text: "Lake Vell froze over in January, and no boat could cross. The island in the middle of the lake still received its mail every day because ______",
    marks: [
      { find: "no boat could cross", tone: "blue", note: "Fact" },
      { find: "still received its mail every day", tone: "green", note: "What needs a reason" },
      { find: "because", tone: "gold", note: "Signal: a reason comes next" },
    ],
  },
  strategy: {
    name: "Ask why, then test",
    steps: [
      "Read the words before the blank: because, since and given that ask for a reason.",
      "Say the statement that needs the reason in your own words.",
      "Ask: what would have to be true for that statement to follow?",
      "Test each choice after because. Cross out repeats, side facts and facts that point the other way.",
    ],
  },
  tries: [
    {
      text: ASK,
      passage:
        "Corin Island gets most of its food by ferry. Last October, a storm damaged the ferry, and no boat reached the island for sixteen days. Even so, the shelves of the island's only grocery store were never empty during that time, because ______",
      choices: [
        "the island's people buy most of their food at the grocery store.",
        "the grocery store had food to sell on every one of the sixteen days.",
        "the store's owner had filled a storeroom with food before the storm.",
        "the ferry needed longer repairs than the island's people had expected.",
      ],
      right: 2,
      why: "The statement that needs a reason: the shelves were never empty, although no ferry came. A full storeroom explains how. Food to sell on every day says the same as never empty, the **Repeats the statement** trap. Many buyers and long repairs would make empty shelves more likely, the **Points the other way** trap.",
      twin: {
        text: ASK,
        passage:
          "The village of Hale gets its electricity through a single line that crosses a mountain. In March, snow broke the line, and the village had no electricity for five days. The village's clinic stayed warm and bright the whole time, because ______",
        choices: [
          "the clinic has a generator that runs on its own fuel.",
          "the clinic had heat and light on all five days.",
          "the clinic uses more electricity than any other building in Hale.",
          "the snow made the mountain road too dangerous for repair crews.",
        ],
        right: 0,
        why: "The statement that needs a reason: the clinic stayed warm and bright, although the village had no electricity. A generator with its own fuel explains how. Heat and light on all five days says the same as warm and bright, the **Repeats the statement** trap. Heavy use and a closed road would make a dark clinic more likely, the **Points the other way** trap.",
      },
    },
    {
      text: ASK,
      passage:
        "While digging at the site of a house that burned down around the year 1150, archaeologists found a clay jar full of dried beans. Some visitors to the site wondered whether a later traveler had left the jar there. The archaeologists are sure that the jar was in the house before the fire, given that ______",
      choices: [
        "dried beans were a common food in the region long after 1150.",
        "the jar lay under the burned beams of the fallen roof.",
        "the jar was found at the site of the house.",
        "clay jars were made in many different shapes and sizes.",
      ],
      right: 1,
      why: "The statement that needs a reason: the jar was there before the fire. A jar under the burned roof must have been in place when the roof fell. Beans eaten long after 1150 would leave room for a later traveler, the **Points the other way** trap. The place where the jar was found is already in the text, the **Repeats the statement** trap. The shapes of jars say nothing about time, the **Side fact** trap.",
      twin: {
        text: ASK,
        passage:
          "Workers repairing an old inn took down a wall panel and found an undated letter behind the panel. The inn's records show that the panel was nailed in place in 1840. The town's historian argues that the letter cannot have been written after 1840, given that ______",
        choices: [
          "letters from the 1800s are often found in old buildings.",
          "the letter was found behind the wall panel.",
          "guests stayed at the inn for many years after 1840.",
          "the panel had never been removed before the workers took it down.",
        ],
        right: 3,
        why: "The statement that needs a reason: the letter is not from after 1840. If the panel was never removed, no one could have put a later letter behind the panel. Guests after 1840 would make a later letter possible, the **Points the other way** trap. The place behind the panel is already in the text, the **Repeats the statement** trap. Letters in other old buildings do not date this one, the **Side fact** trap.",
      },
    },
    {
      text: ASK,
      passage:
        "In a study in Oregon, tomato plants that were watered early in the morning lost far less water to the air than tomato plants that were watered at noon. After reading the study, a farmer in New Mexico began to water her squash plants early in the morning in order to save water. In making this change, the farmer may have assumed that ______",
      choices: [
        "the time of watering affects squash in New Mexico much as it affects tomatoes in Oregon.",
        "tomato plants watered early in the morning lose less water to the air than those watered at noon.",
        "squash plants need more water each day than tomato plants do.",
        "farms in New Mexico receive less rain in a year than farms in Oregon do.",
      ],
      right: 0,
      why: "The study is about tomatoes in Oregon, and the farmer grows squash in New Mexico. Her plan makes sense only if the finding also holds for her plants and her place, so that is the assumption. The sentence about tomato plants is what the study showed, so nobody has to assume that, the **Repeats the statement** trap. How much water squash needs and how much rain falls do not link the two farms, the **Side fact** trap.",
      twin: {
        text: ASK,
        passage:
          "In one experiment, office workers who took a short walk after lunch made fewer typing mistakes in the afternoon than workers who stayed at their desks. The manager of a warehouse read about the experiment and gave her truck drivers time for a walk after lunch, hoping for fewer driving mistakes. In making this change, the manager may have assumed that ______",
        choices: [
          "truck drivers make more mistakes in the afternoon than office workers do.",
          "office workers who walked after lunch made fewer typing mistakes.",
          "a walk after lunch helps drivers at their work much as it helps office workers at theirs.",
          "drivers prefer a walk after lunch to a longer lunch.",
        ],
        right: 2,
        why: "The experiment is about typing in an office, and the manager's workers drive trucks. Her plan makes sense only if a walk helps drivers in the same way. The sentence about office workers is what the experiment showed, so nobody has to assume that, the **Repeats the statement** trap. What drivers prefer, and who makes more mistakes, do not link the walk to better driving, the **Side fact** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Repeats the statement",
      text: "The choice says again, in other words, what the text has already said. A reason has to add something new.",
    },
    {
      name: "Points the other way",
      text: "The choice sounds connected, but the fact would make the statement less likely. Read the whole sentence with the choice in place.",
    },
    {
      name: "Side fact",
      text: "The choice is on the same topic, but the statement would be just as likely without that fact.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Read across the because",
    steps: [
      "Read the statement, then because, then the choice, as one sentence.",
      "Ask: does the choice answer why?",
      "If two choices are left, take the one without which the statement would no longer make sense.",
    ],
  },
  quiz: [
    {
      passage:
        "Most trees on the Orrin Plain lose their leaves during the long dry season. The river fig, however, keeps its leaves all year, because ______",
      text: ASK,
      choices: [
        "its leaves stay on its branches in every season.",
        "its roots reach water that lies deep under the ground.",
        "the dry season on the plain lasts for seven months.",
        "its fruit is eaten by birds and monkeys.",
      ],
      right: 1,
      why: "The statement that needs a reason: the river fig keeps its leaves when other trees lose theirs. Water deep under the ground explains the difference. Leaves that stay in every season is the same statement again: the **Repeats the statement** trap. A dry season of seven months would make a tree more likely to lose its leaves: the **Points the other way** trap. Birds and monkeys are a **Side fact**.",
      subject: "reading",
    },
    {
      passage:
        "A city closed one of its busiest streets to cars for a month. Shop owners on the street feared that they would lose customers. Instead, sales on the street went up that month, most likely because ______",
      text: "A student wants to complete this text. What should the student do first?",
      choices: [
        "Look for a choice that says what the city will do next.",
        "Decide whether closing streets to cars is a good idea.",
        "Look for a choice that says again that sales went up.",
        "Say what needs a reason: sales went up although the street was closed to cars.",
      ],
      right: 3,
      why: "Because asks for a reason, so first say what the reason has to explain: higher sales on a street without cars. Then a choice such as more people walked past the shops is easy to recognize. What the city does next would be a conclusion or a plan, not a reason. Saying again that sales went up is the **Repeats the statement** trap. The student's own opinion about cars is not in the text.",
      subject: "reading",
    },
    {
      passage:
        "Painter Ivo Marek signed almost all of his paintings. A museum owns an unsigned portrait that was found in Marek's studio after his death. The museum's experts do not think that the missing signature proves that someone else painted the portrait, since ______",
      text: "A student completed the text with the portrait has no signature. Why is that choice wrong?",
      choices: [
        "It repeats a fact from the text and gives no reason for the experts' view.",
        "It is false: the text says that the portrait is signed.",
        "It proves that the portrait was painted by someone else.",
        "It is about a different painter.",
      ],
      right: 0,
      why: "The text already calls the portrait unsigned, so the choice adds nothing: the **Repeats the statement** trap. A real reason would explain how Marek could have left the portrait unsigned, for example that he signed a painting only when he sold it. The choice is not false, since the portrait is unsigned. A missing signature proves nothing about who painted the portrait, and no other painter is named.",
      subject: "reading",
    },
    {
      passage:
        "A company tested a new running shoe with 400 people. Runners in the new shoe finished a one-mile run 20 seconds faster, on average, than runners in an older shoe. A sports scientist warns that the shoe itself may not have caused the difference, given that ______",
      text: ASK,
      choices: [
        "the runners in the new shoe finished the mile faster than the runners in the older shoe.",
        "400 people is a large number for a test of a running shoe.",
        "the runners who received the new shoe had trained more than the runners who received the older one.",
        "the company plans to sell the new shoe in more than 30 countries.",
      ],
      right: 2,
      why: "The scientist doubts that the shoe caused the faster times, so the blank needs another possible cause: more training. The faster times are already in the text: the **Repeats the statement** trap. A large test is a reason to trust the result, not to doubt the result: the **Points the other way** trap. The plan to sell the shoe is a **Side fact**.",
      subject: "reading",
    },
    {
      passage:
        "Biologists know that the trick of opening mussels by dropping them on rocks spread across Tarn Island by copying: the first birds seen doing so, in 1970, were soon copied by others nearby. In 1985, birds on Skerry Island, 90 kilometers away, began to drop mussels on rocks too. Biologist Lene Dahl argues that the birds of Skerry Island did not copy the birds of Tarn Island but found the trick by themselves. Her argument is reasonable, since ______",
      text: ASK,
      choices: [
        "the birds of both islands drop mussels on rocks to open them.",
        "the birds of Skerry Island began to drop mussels 15 years after the birds of Tarn Island did.",
        "birds of this kind learn quickly from the birds around them.",
        "birds of this kind never fly more than 20 kilometers from the island where they hatch.",
      ],
      right: 3,
      why: "Dahl says that one group did not copy the other. If the birds never fly more than 20 kilometers from home, birds from two islands 90 kilometers apart can never have watched each other. Dropping mussels on both islands is already in the text: the **Repeats the statement** trap. The 15 years are in the text too, and a later start fits copying just as well. Quick learners would make copying more likely: the **Points the other way** trap.",
      subject: "reading",
    },
  ],
};

export default lesson;
