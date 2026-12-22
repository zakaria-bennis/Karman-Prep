import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "rw-text-structure",
  spot: "The question asks which choice best describes the overall structure of the text. Each choice reads like a recipe: it presents this, then does that.",
  rules: ["Label every sentence", "Same jobs, same order", "Describes is not criticizes"],
  figure: {
    kind: "passage",
    text: "For decades, people believed that goldfish remember things for only a few seconds. In one classroom test, goldfish learned to swim to a red card for food and still did it a month later. Their memories, it seems, last far longer than their reputation suggests.",
    marks: [
      {
        find: "people believed that goldfish remember things for only a few seconds",
        tone: "blue",
        note: "1 Old belief",
      },
      { find: "still did it a month later", tone: "red", note: "2 Evidence against it" },
      {
        find: "last far longer than their reputation suggests",
        tone: "green",
        note: "3 New conclusion",
      },
    ],
  },
  strategy: {
    name: "Label each sentence",
    steps: [
      "Label each sentence's job in two or three words.",
      "Put the labels in order: that is your prediction.",
      "Check each choice part by part, in order.",
      "Cross out any choice with one wrong part or a verb that is too strong.",
    ],
  },
  tries: [
    {
      text: "Which choice best describes the overall structure of the text?",
      passage:
        "For years, the city's river was too polluted for swimming. In 2015, volunteers began planting trees along its banks and cleaning trash from the water every month. Last summer, for the first time in decades, the city opened a public swimming beach on the river.",
      choices: [
        "It reports a result, then explains the problem that caused it.",
        "It describes a problem, explains how volunteers responded, and reports the result.",
        "It describes a problem, then argues that cities cannot solve it alone.",
        "It praises volunteers, then argues that every city should clean its rivers.",
      ],
      right: 1,
      why: "The text moves in three steps: the river was too polluted, volunteers planted trees and cleaned it, and now there is a swimming beach. The choice that starts with the result gets the order wrong, the **Wrong order** trap, and the arguing choices claim more than the text does.",
      twin: {
        text: "Which choice best describes the overall structure of the text?",
        passage:
          "Many students at one high school skipped breakfast because the bus came too early to eat at home. The school began handing out free breakfast bags at the front door each morning. Within a year, teachers reported fewer students feeling tired in first-period classes.",
        choices: [
          "It describes a problem, then explains why the school's plan failed.",
          "It reports a result, then explains the problem behind it.",
          "It criticizes the bus schedule, then argues that every school should serve breakfast.",
          "It describes a problem, explains the school's response, and reports the result.",
        ],
        right: 3,
        why: "The text moves from a problem (students skipped breakfast), to a response (free breakfast bags), to a result (fewer tired students). Starting with the result gets the order wrong, the **Wrong order** trap, and nothing in the text says the plan failed.",
      },
    },
    {
      text: "Which choice best describes the overall structure of the text?",
      passage:
        "Some people say video games only waste time. Yet many games ask players to plan ahead and solve hard puzzles. And team games often require players to talk clearly and work together to win.",
      choices: [
        "It presents a view, then offers two points that support it.",
        "It describes how video games are made, then compares them with board games.",
        "It presents a view, then offers two points that push back against it.",
        "It proves that video games are better than any other hobby.",
      ],
      right: 2,
      why: 'The text opens with a view (games only waste time), and "Yet" turns against it with two points: planning and teamwork. The support choice gets the direction wrong, since the points argue against the view. Proves is too strong, the **Strong verb** trap.',
      twin: {
        text: "Which choice best describes the overall structure of the text?",
        passage:
          "Many people believe that cities have no room for wildlife. However, peregrine falcons nest on tall buildings in dozens of American cities. And coyotes have been seen living quietly in city parks from Chicago to Los Angeles.",
        choices: [
          "It presents a view, then offers two examples that push back against it.",
          "It presents a view, then offers two examples that support it.",
          "It describes how falcons and coyotes hunt, then compares the two animals.",
          "It proves that wild animals prefer cities to the countryside.",
        ],
        right: 0,
        why: 'The text opens with a belief (cities have no room for wildlife), and "However" turns against it with two examples: falcons and coyotes living in cities. Saying the examples support the view gets the direction wrong, and proves is too strong, the **Strong verb** trap.',
      },
    },
  ],
  traps: [
    {
      name: "Half right",
      text: "The first part of the choice matches and the second does not. Students stop reading once the start looks good, so check every part.",
    },
    {
      name: "Wrong order",
      text: "The right jobs in the wrong sequence, such as a result first when the text ends with it. Match your labels one at a time, left to right.",
    },
    {
      name: "Strong verb",
      text: "Criticizes, disproves or argues when the text only describes, questions or suggests. Each verb in a choice must match what the sentence really does.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Number the sentences",
    steps: [
      "Count the sentences and write a tiny label for each: 1 claim, 2 example, 3 result.",
      "Watch for turn words such as yet, however and but: a new job almost always starts there.",
      "Read each choice as a list, and tick off one part at a time.",
    ],
  },
  quiz: [
    {
      passage:
        "Many cooks assume that a cast-iron pan must never touch soap. Yet the pan's dark coating is oil baked onto the metal, and a mild dish soap will not strip it away. Some cooks even say that a quick wash with soap keeps old food from building up.",
      text: "Which choice best describes the overall structure of the text?",
      choices: [
        "It presents a belief, then gives two reasons to accept it.",
        "It explains how to coat a pan, then lists the tools needed.",
        "It criticizes cooks for being careless with their pans.",
        "It presents a belief, then offers two points that challenge it.",
      ],
      right: 3,
      why: "Label the sentences: a belief (never use soap), then yet and a fact against it (soap will not strip the coating), then more pushback (soap may even help). Prediction: a belief, then two points against it. Two reasons to accept it is half right: the first part matches, then it flips. Criticizes is a strong verb, since the text corrects a belief calmly. And the text never gives steps or tools.",
      subject: "reading",
    },
    {
      passage:
        "In the 1800s, most city streets were lit by gas lamps that workers lit by hand each evening. Electric lights began to replace those lamps in the 1880s. Within a few decades, the lamplighter's job had nearly vanished from large cities.",
      text: "A question asks for the overall structure of this text. What should you do first?",
      choices: [
        "Find the choice with the most forceful verb, such as argues or proves.",
        "Label each sentence's job, such as old way, change and result.",
        "Read the first sentence closely and match a choice to it.",
        "Pick the choice that mentions gas lamps, since the text is about them.",
      ],
      right: 1,
      why: "First label each sentence's job: the old way (gas lamps lit by hand), the change (electric lights), the result (the job vanished). Those labels in order are your prediction. Matching a choice to the first sentence alone is how students fall for half right choices. Hunting for a forceful verb leads straight to the strong verb trap. A choice that mentions gas lamps can still list the wrong jobs.",
      subject: "reading",
    },
    {
      passage:
        "Scientists once thought that bats find their food only by sound. Later experiments showed that some bats also use smell to locate ripe fruit and flowers. Researchers now describe bat senses as working together rather than alone.",
      text: "A student said the text presents an idea, offers evidence that supports it, and then restates it. Why is that answer wrong?",
      choices: [
        "It is half right: the text presents an idea, but the evidence goes against it.",
        "It has the wrong order: the evidence comes before the idea.",
        "It has a strong verb: presents is too forceful for this text.",
        "It is not wrong: the experiments support the idea about sound.",
      ],
      right: 0,
      why: "Label the jobs: an old idea (food found only by sound), evidence against it (some bats also use smell), and a new view (the senses work together). The student's answer starts right, then says the evidence supports the idea, so it is half right. The text does put the idea first, so wrong order does not fit. Presents is a mild verb. And the experiments show more than sound, so they cut against only by sound.",
      subject: "reading",
    },
    {
      text: "Which question asks you to describe the order of jobs across a whole text?",
      choices: [
        "Which choice best states the main purpose of the text?",
        "Which choice best describes the function of the underlined sentence in the text as a whole?",
        "Which choice best describes the overall structure of the text?",
        "Which choice best states the main idea of the text?",
      ],
      right: 2,
      why: "A structure question asks how the whole text is built, so you label every sentence and match the list in order. A main purpose question asks for one overall goal, such as to explain or to challenge. A function question asks about one underlined sentence, not the whole text. A main idea question asks what the text says, not how it is put together.",
      subject: "reading",
    },
    {
      passage:
        "For years, the town's planners judged the new riverside park by one number: how many people visited it each month. A recent survey of residents, however, asked different questions, such as whether people felt safe there and whether they met neighbors in the park. Many who visited only rarely said the park had changed how they felt about their neighborhood. The planners now argue that visitor counts alone miss much of what a park does for a town.",
      text: "Which choice best describes the overall structure of the text?",
      choices: [
        "It describes a way of judging success, then reports a survey that confirms it was the right measure.",
        "It describes a way of judging success, reports a survey that shows its limits, and presents a revised view.",
        "It presents a revised view, then describes the survey that led the planners to it.",
        "It criticizes the park's design, then proposes a better plan for the riverside.",
      ],
      right: 1,
      why: "Label the jobs: one measure (visitor counts), a survey that asked more and found something the counts missed, and the planners' new view. Prediction: a measure, evidence of its limits, a revised view. Confirms it was the right measure is half right: the survey showed the count's limits, not its strength. Presenting the new view first is the wrong order, since the text ends with it. Criticizes the park's design is a strong verb, and the text never discusses design.",
      subject: "reading",
    },
  ],
};

export default lesson;
