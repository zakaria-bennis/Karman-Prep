import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-samples-and-margin-of-error-range",
    title: "The estimate, give or take the margin",
    steps: [
      {
        do: "work",
        say: "A margin of error goes **both ways**.",
        text: "56% of a random sample support a park. The margin of error is 4 points.",
        lines: [
          {
            say: "The low end",
            show: "$56 - 4 = 52\\%$",
            wrong: ["$56 - 2 = 54\\%$"],
            no: ["The whole margin goes down, not half of it."],
          },
          {
            say: "The high end",
            show: "$56 + 4 = 60\\%$",
            wrong: ["$56 + 2 = 58\\%$"],
            no: ["The whole margin goes up, not half of it."],
          },
        ],
        why: "The true number is likely between 52% and 60%.",
      },
      {
        do: "sort",
        say: "A sample can never be **certain**.",
        ask: "56% of a random sample support a park. The margin of error is 4 points. Is it fair to say?",
        bins: ["Fair", "Too sure"],
        cards: [
          {
            text: "It is plausible that 52% to 60% support it.",
            bin: 0,
            no: "Plausible, and inside the range. That is all a sample can say.",
          },
          { text: "Exactly 56% support it.", bin: 1, no: "Exactly? Only a sample was asked." },
          { text: "All voters like parks.", bin: 1, no: "All is far too much for any sample." },
          {
            text: "The true share is likely near 56%.",
            bin: 0,
            no: "Likely, and near. That is fair.",
          },
        ],
        why: "Likely and plausible are fair. Exactly, all and certainly are not.",
      },
      {
        do: "choose",
        say: "A claim is plausible when its number is **inside the range**.",
        text: "A company says its bags weigh 500 grams on average. A random sample gives an average of 503 grams, with a margin of error of 4 grams.",
        ask: "Is the company's claim plausible?",
        options: [
          "Yes, 500 is between 499 and 507",
          "No, the sample gave 503",
          "Yes, every bag weighs between 499 and 507 grams",
        ],
        right: 0,
        no: [
          null,
          "503 is only an estimate. Look at the whole range, from 499 to 507.",
          "The range is for the average of all the bags. A single bag can be outside the range.",
        ],
        why: "$503 - 4 = 499$ and $503 + 4 = 507$. The claim of 500 is inside.",
      },
      {
        do: "choose",
        say: "A **larger random sample** gives a smaller margin of error.",
        text: "A random sample of 100 students had a margin of error of 9 points. A new random sample from the same school has 400 students.",
        ask: "What margin of error is most likely for the new sample?",
        options: ["Smaller than 9 points", "Exactly 9 points", "Larger than 9 points"],
        right: 0,
        no: [
          null,
          "More students were asked, so the new estimate is more precise.",
          "Asking more students makes the estimate more precise, not less.",
        ],
        why: "More people chosen at random, a more precise estimate, a smaller margin.",
      },
    ],
  },
  {
    id: "m-samples-and-margin-of-error-reach",
    title: "Range and reach",
    steps: [
      {
        do: "choose",
        say: "A sample speaks only for **the group it came from**.",
        text: "400 voters in Pine City were chosen at random.",
        ask: "Whom does the result tell you about?",
        options: [
          "All voters in the state",
          "All voters in Pine City",
          "Only the 400 who were asked",
        ],
        right: 1,
        no: [
          "No one outside Pine City could be chosen.",
          null,
          "They were chosen at random, so they do speak for the city's voters.",
        ],
        why: "They were drawn from Pine City's voters, so it reaches them, and no one else.",
      },
      {
        do: "fill",
        say: "To estimate a count, multiply the rate by the **whole group**.",
        text: "18% of 250 students asked walk to class. Of all 3,000, that is about $0.18 \\cdot 3000 =$ []",
        at: {},
        tiles: ["$45$", "$540$", "$2460$"],
        right: 1,
        no: ["That is 18% of the 250 who were asked.", null, "Those are the ones who do not walk."],
        why: "The rate comes from the sample. The count comes from all 3,000.",
      },
      {
        do: "choose",
        say: "**Volunteers** are not a random sample.",
        text: "A website asks its visitors to vote, and 9,000 people do.",
        ask: "Would 90,000 votes make this a random sample?",
        options: [
          "Yes, a larger sample is always random",
          "No, it is still only those who chose to vote",
        ],
        right: 1,
        no: ["More of the same people is still the same people.", null],
        why: "A bigger random sample has a smaller margin. A bigger crowd of volunteers is still a crowd of volunteers.",
      },
    ],
  },
  {
    id: "m-samples-and-margin-of-error-cause",
    title: "Does the study show a cause?",
    steps: [
      {
        do: "sort",
        say: "**Random** can happen twice: who gets in, and who gets what.",
        ask: "Which one is it?",
        bins: ["Who gets in", "Who gets what"],
        cards: [
          {
            text: "500 adults were chosen at random from the city.",
            bin: 0,
            no: "The sentence says how people came into the study.",
          },
          {
            text: "Half were randomly assigned to stretch.",
            bin: 1,
            no: "The sentence says who got the treatment.",
          },
          {
            text: "A coin toss decided which plants got the new soil.",
            bin: 1,
            no: "The sentence says who got the treatment.",
          },
          {
            text: "Names were drawn from a list of all students.",
            bin: 0,
            no: "The sentence says how people came into the study.",
          },
        ],
        why: "Chosen at random: the result reaches the whole group. Assigned at random: the study can show a cause.",
      },
      {
        do: "choose",
        say: "Not assigned at random? Then the study shows a **link**, not a cause.",
        text: "Adults who use the parks more also rate their health higher. No one told them how often to go.",
        ask: "What does this show?",
        options: ["Parks cause better health", "Park use and health are linked"],
        right: 1,
        no: ["The adults chose for themselves. Perhaps healthy people simply go out more.", null],
        why: "No one was assigned to use the parks, so only a link is fair.",
      },
      {
        do: "work",
        say: "Now ask both questions, one after the other.",
        text: "120 volunteer runners. Half were randomly assigned to stretch, and those got fewer injuries.",
        lines: [
          {
            say: "Assigned at random?",
            show: "Yes, so stretching likely caused it",
            wrong: ["No, so it is only a link"],
            no: ["The text says randomly assigned. That is what makes a cause fair to claim."],
          },
          {
            say: "Chosen at random?",
            show: "No, so only runners like these",
            wrong: ["Yes, so all runners"],
            no: ["The runners were volunteers. No one chose them at random."],
          },
        ],
        why: "Stretching likely caused fewer injuries, among runners like those in the study.",
      },
    ],
  },
];

export default parts;
