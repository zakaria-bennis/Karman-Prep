import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-samples-and-margin-of-error",
  spot: "A survey or sample of some people or things, a percent or a mean, and the words margin of error, estimate, plausible, or population. Or a study, and the question is what the study allows you to say.",
  rules: [
    "Range: estimate $\\pm$ margin",
    "Larger random sample: smaller margin",
    "Chosen at random: reaches that group",
    "Assigned at random: can show a cause",
  ],
  figure: { kind: "sample", random: true, estimate: "56%", margin: "±4%", label: "400 voters" },
  strategy: {
    name: "Range, reach, cause",
    steps: [
      "Range: go from the estimate minus the margin up to the estimate plus the margin.",
      "Reach: were the people chosen at random? Then the result speaks for the group they were chosen from, and for no one else. For a count, multiply the rate by that whole group.",
      "Cause: was the treatment assigned at random? Then the study can show a cause. Without random assignment, the study shows only a link.",
      "Cross out every choice that says more than that. Exactly, all and certainly are too strong.",
    ],
  },
  tries: [
    {
      text: "A random sample of 1,000 adults in Elm Town found that 40% walk to work. The margin of error is 3 percentage points. Which conclusion is best supported?",
      choices: [
        "Exactly 40% of all Elm Town adults walk to work.",
        "It is plausible that between 38.5% and 41.5% of all Elm Town adults walk to work.",
        "It is plausible that between 37% and 43% of all Elm Town adults walk to work.",
        "It is plausible that between 37% and 43% of all adults in the state walk to work.",
      ],
      right: 2,
      why: "The sample is random and drawn from Elm Town adults, so it speaks for them. The range is $40\\% - 3\\% = 37\\%$ to $40\\% + 3\\% = 43\\%$. The state choice is the **Wrong population** trap: the sample speaks only for Elm Town.",
      twin: {
        text: "A random sample of 300 students at Lake High School found that 65% take the bus. The margin of error is 5 percentage points. Which conclusion is best supported?",
        choices: [
          "It is plausible that between 60% and 70% of all Lake High School students take the bus.",
          "Exactly 65% of all Lake High School students take the bus.",
          "It is plausible that between 62.5% and 67.5% of all Lake High School students take the bus.",
          "It is plausible that between 60% and 70% of all high school students in the country take the bus.",
        ],
        right: 0,
        why: "The sample is random and drawn from Lake High School, so it speaks for its students. The range is $65\\% - 5\\% = 60\\%$ to $65\\% + 5\\% = 70\\%$. Exactly 65% is the **Too sure** trap: an estimate is never exact.",
      },
    },
    {
      text: "A random sample of 200 of the 2,500 employees at a company found that 12% bike to work. Based on the sample, about how many of the company's employees bike to work?",
      choices: ["$24$", "$2200$", "$30$", "$300$"],
      right: 3,
      why: "The sample is random, so its rate can stand for all 2,500 employees: $0.12 \\times 2500 = 300$. 24 is 12% of the 200 people in the sample, the **Wrong population** trap: multiply by the population.",
      twin: {
        text: "A random sample of 200 of the 6,000 residents of a town found that 35% own a dog. Based on the sample, about how many of the town's residents own a dog?",
        choices: ["$70$", "$2100$", "$3900$", "$210$"],
        right: 1,
        why: "The sample is random, so its rate can stand for all 6,000 residents: $0.35 \\times 6000 = 2100$. 70 is 35% of the 200 people in the sample, the **Wrong population** trap: multiply by the population.",
      },
    },
    {
      text: "A teacher asked for volunteers and got 80 students. Half were randomly assigned to study with flashcards each night, and half were not. After a month, the flashcard group scored higher on a vocabulary test. Which conclusion is best supported?",
      choices: [
        "No conclusion can be drawn, because the students were volunteers.",
        "Using flashcards is linked to higher scores, but it cannot be said to cause them.",
        "Using flashcards likely causes higher scores for all students.",
        "Using flashcards likely caused higher scores among students like those in the study.",
      ],
      right: 3,
      why: "The students volunteered, so the result reaches only students like them. But the flashcards were given out at random, so a cause is fair to claim. Saying that flashcards are only linked to higher scores claims less than the study shows.",
      twin: {
        text: "A gym asked for volunteers and got 60 members. Half were randomly assigned to a new workout plan, and half kept their usual plan. After 8 weeks, the new plan group lifted more weight, on average. Which conclusion is best supported?",
        choices: [
          "No conclusion can be drawn, because the members were volunteers.",
          "The new plan likely caused heavier lifts among members like those in the study.",
          "The new plan is linked to heavier lifts, but it cannot be said to cause them.",
          "The new plan likely causes heavier lifts for all gym members.",
        ],
        right: 1,
        why: "The plan was given out at random, so a cause is fair to claim. But the members volunteered, so the result reaches only members like them. All gym members is the **Wrong population** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Too sure",
      text: "The estimate is not exact, and the true value is only likely to be in the range. Choices with exactly, all, every or certainly claim too much.",
    },
    {
      name: "Wrong population",
      text: "A sample speaks only for the group it was drawn from. A survey of one gym's members says nothing sure about all adults. Volunteers speak only for people like themselves, however many of them there are. For a count, multiply by the population, not the sample.",
    },
    {
      name: "Cause from a survey",
      text: "In a survey, people choose for themselves what they do, and something else may drive both results. Without random assignment, a study shows a link and not a cause.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Only the arithmetic",
    steps: [
      "Read the setup by hand: who was sampled, and how.",
      "Use the calculator only for the ends of the range or for a count.",
    ],
    type: ["56-4", "56+4", "0.18*3000"],
    note: "This skill is about reading the setup, so by hand is usually faster. The calculator saves a little time only on a count, such as 18% of 3,000.",
  },
  quiz: [
    {
      text: "A researcher chose 120 of the 900 students at Lakeside High School at random and asked how many hours they sleep on school nights. The sample mean was 7.1 hours, with a margin of error of 0.3 hours. Which conclusion is best supported?",
      choices: [
        "The mean for all students at Lakeside High is exactly 7.1 hours.",
        "The mean for all high school students in the country is plausibly between 6.8 and 7.4 hours.",
        "The mean for all students at Lakeside High is plausibly between 6.8 and 7.4 hours.",
        "Every student at Lakeside High sleeps between 6.8 and 7.4 hours.",
      ],
      right: 2,
      why: "Build the range: $7.1 - 0.3 = 6.8$ and $7.1 + 0.3 = 7.4$, and the sample came from Lakeside High, so the range is for that school's mean. The whole country is the **Wrong population** trap. Exactly 7.1 is the **Too sure** trap. Every student is also Too sure: the range is for the mean, and single students vary far more.",
      subject: "math",
    },
    {
      text: "A researcher plans to survey a city's adults about a new bus route. Which plan would most likely give the smallest margin of error?",
      choices: [
        "Survey 1,200 adults chosen at random from the city.",
        "Survey 300 adults who volunteer online.",
        "Survey 400 adults chosen at random from the city.",
        "Survey 400 adults chosen at random from one neighborhood.",
      ],
      right: 0,
      why: "A larger random sample gives a smaller margin of error, so 1,200 adults chosen at random wins. The 300 volunteers are few, and they were not chosen at random. 400 at random is a smaller sample with a bigger margin. One neighborhood is the **Wrong population** trap, because the question is about the whole city.",
      subject: "math",
    },
    {
      text: "A random sample of 500 adults in a county found that 38% ride a bus each week, with a margin of error of 5 percentage points. What is the largest plausible number of the county's 20,000 adults who ride a bus each week?",
      choices: ["$190$", "$7600$", "$6600$", "$8600$"],
      right: 3,
      why: "The largest plausible rate is the top of the range, $38 + 5 = 43$ percent, so the number is $0.43 \\times 20000 = 8600$ adults. 7,600 is 38% of the county, which is the estimate and not the largest plausible number. 6,600 uses the bottom of the range, 33%. 190 is the **Wrong population** trap: it counts riders in the sample only.",
      subject: "math",
    },
    {
      text: "A survey of 1,000 randomly chosen adults in a state found that adults who eat breakfast every day report fewer sick days. A news report says: eating breakfast prevents illness for the state's adults. Why is the report's claim not supported?",
      choices: [
        "The adults were not randomly chosen from the state.",
        "A survey of 1,000 adults is too small to say anything about a state.",
        "The claim should be about adults in the whole country, not just the state.",
        "No one was randomly assigned to eat breakfast, so the survey shows only a link.",
      ],
      right: 3,
      why: "Prevents is a cause, and a cause needs random assignment. Adults chose whether to eat breakfast, so the report falls into the **Cause from a survey** trap; people with healthy habits may both eat breakfast and get sick less. The adults were chosen at random, so the state is fine. 1,000 is plenty. The whole country would be the **Wrong population** trap.",
      subject: "math",
    },
    {
      text: "A company chose 200 of its 5,000 employees at random. Half of the chosen employees were randomly assigned to work at standing desks for a month, and the rest kept their usual desks. The standing group reported less back pain. Which conclusion is best supported?",
      choices: [
        "Standing desks likely reduce back pain for office workers at every company.",
        "Standing desks are linked to less back pain at the company, but no cause can be claimed.",
        "Standing desks likely reduce back pain for the company's employees.",
        "Standing desks likely reduce back pain, but only for the 200 employees in the study.",
      ],
      right: 2,
      why: "The employees were randomly chosen from the company, and the desks were randomly assigned. So a cause is fair, and it reaches the company's 5,000 employees. Every company is the **Wrong population** trap. The other two choices claim too little. Random assignment does allow a cause, and random selection does reach beyond the 200.",
      subject: "math",
    },
  ],
};

export default lesson;
