import type { Lesson } from "../types";

const ASK =
  "Which choice most effectively uses relevant information from the notes to accomplish this goal?";
const INTRO = "While researching a topic, a student has taken the following notes:";

const lesson: Lesson = {
  id: "rw-notes-presenting-a-study",
  spot: "A list of notes, then a goal that asks you to introduce or describe someone or something, to explain why, how or what, or to present a study.",
  rules: [
    "Introduce = say who or what first",
    "Why = the reason",
    "How = the steps or the way",
    "Findings = what the study showed",
  ],
  figure: {
    kind: "notes",
    goal: "Explain why flamingos are pink.",
    notes: [
      "Flamingos live beside shallow lakes.",
      "They eat algae and small shrimp.",
      "Both foods hold a red-orange color.",
      "The color builds up in the birds' feathers.",
      "A flamingo often stands on one leg.",
    ],
    pick: [1, 2, 3],
  },
  strategy: {
    name: "Goal to checklist",
    steps: [
      "Mark the goal's verb: introduce, describe, explain or present.",
      "Write a short checklist: who or what is it, the reason, the steps, or the finding.",
      "If the goal names an audience, ask what those readers already know.",
      "Cross out any choice that misses an item. Use the notes only to confirm.",
    ],
  },
  tries: [
    {
      text: "The student wants to introduce Moreno's research to an audience unfamiliar with Moreno. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
      passage:
        "While researching a topic, a student has taken the following notes:\n\n• Lucia Moreno is a marine biologist.\n\n• Moreno studies how octopuses solve problems.\n\n• In 2022, she gave octopuses jars with crabs sealed inside.\n\n• Most octopuses learned to twist the lids open.",
      choices: [
        "Moreno found that most octopuses learned to twist the lids open.",
        "In 2022, Moreno gave octopuses jars with crabs inside.",
        "Marine biologist Lucia Moreno studies how octopuses solve problems, such as opening sealed jars.",
        "Octopuses live in oceans around the world.",
      ],
      right: 2,
      why: "A new audience needs to know who Moreno is and what she studies, and only the third choice says both. The first two use her last name alone with no introduction, the **Missing context** trap.",
      twin: {
        text: "The student wants to introduce Mensah's research to an audience unfamiliar with Mensah. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
        passage:
          "While researching a topic, a student has taken the following notes:\n\n• Kofi Mensah is an astronomer.\n\n• Mensah studies planets around other stars.\n\n• In 2023, he measured the light from a distant star.\n\n• He found a planet about the size of Earth.",
        choices: [
          "Astronomer Kofi Mensah studies planets around other stars, such as one about the size of Earth.",
          "Mensah found a planet about the size of Earth.",
          "In 2023, Mensah measured the light from a distant star.",
          "Some stars are very far from Earth.",
        ],
        right: 0,
        why: "Readers who do not know Mensah need his full name, his field and his topic, and only the first choice gives all three. The others jump to a result or a method with no introduction, the **Missing context** trap.",
      },
    },
    {
      text: "The student wants to explain why the workshop dries its wood outdoors. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
      passage:
        "While researching a topic, a student has taken the following notes:\n\n• A workshop in Vermont has made wooden boats since 1948.\n\n• The workshop dries its wood outdoors for two years.\n\n• Wood that dries quickly in an oven can crack.\n\n• Wood that dries slowly in open air stays strong.\n\n• The boats are sold in twelve countries.",
      choices: [
        "A workshop in Vermont, which dries its wood outdoors, has made wooden boats since 1948.",
        "Because wood that dries slowly in open air stays strong, the workshop dries its wood outdoors.",
        "The workshop dries its wood outdoors for two years before using the wood in boats that are sold in twelve countries.",
        "Wood that dries quickly in an oven can crack, but the workshop's boats are sold in twelve countries.",
      ],
      right: 1,
      why: "Why asks for a reason, and because wood that dries slowly stays strong is the reason for drying the wood outdoors. The two years tell how long the drying takes, not why the workshop does it, the **Wrong question** trap. The sentence about ovens has half of the reason but never says that the workshop dries its wood outdoors, the **Missing part** trap.",
      twin: {
        text: "The student wants to explain how the dam gives salmon a way upstream. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
        passage:
          "While researching a topic, a student has taken the following notes:\n\n• Salmon swim up the Arlen River each fall to lay their eggs.\n\n• A dam was built across the river in 1956.\n\n• The dam has a fish ladder, a row of small pools that rise like stairs.\n\n• Salmon leap from pool to pool until they are above the dam.",
        choices: [
          "Salmon swim up the Arlen River each fall because they lay their eggs there.",
          "A dam has stood across the Arlen River, where salmon lay their eggs, since 1956.",
          "Salmon pass the dam by leaping up a fish ladder, a row of small pools that rise like stairs.",
          "The dam across the Arlen River has a fish ladder, which was built to help salmon.",
        ],
        right: 2,
        why: "How asks for the way the salmon get past the dam: by leaping up a row of pools. The choice about eggs gives a reason, so the choice answers why, the **Wrong question** trap. The last choice names the fish ladder but never tells how the ladder works, the **Missing part** trap.",
      },
    },
    {
      text: "The student wants to present the study's findings. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
      passage:
        "While researching a topic, a student has taken the following notes:\n\n• In 2020, biologist Tomas Ferro studied how noise affects songbirds.\n\n• His team recorded robins in quiet parks and next to busy roads.\n\n• Robins near roads sang at a higher pitch.\n\n• Higher notes are easier to hear over low traffic noise.",
      choices: [
        "In 2020, biologist Tomas Ferro studied how noise affects songbirds.",
        "Ferro's team recorded robins in quiet parks and next to busy roads.",
        "In a 2020 study, Tomas Ferro found that robins living next to busy roads sang at a higher pitch than robins in quiet parks.",
        "Higher notes are easier to hear over low traffic noise.",
      ],
      right: 2,
      why: "Findings are what the study found: robins near roads sang higher. The first choice gives the aim and the second the method, the **Wrong question** trap, and the last is background.",
      twin: {
        text: "The student wants to present the study's findings. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
        passage:
          "While researching a topic, a student has taken the following notes:\n\n• In 2019, nutrition scientist Asha Rao studied snacks and attention.\n\n• She gave 80 students either an apple or a candy bar before class.\n\n• She then timed how long each student stayed on task.\n\n• Students who ate apples stayed on task about ten minutes longer.",
        choices: [
          "Rao gave 80 students either an apple or a candy bar before class.",
          "In a 2019 study of 80 students, Asha Rao found that students who ate apples stayed on task about ten minutes longer than those who ate candy bars.",
          "In 2019, nutrition scientist Asha Rao studied snacks and attention.",
          "Many students eat snacks before class.",
        ],
        right: 1,
        why: "Only the second choice gives the result: apple eaters stayed on task longer. The first gives the method and the third the aim, the **Wrong question** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Wrong question",
      text: "The goal asks why, and the choice tells when, how long or how. Or the goal asks for the findings, and the choice gives the method.",
    },
    {
      name: "Missing part",
      text: "The choice does half of the job: the researcher without the result, or the explanation without the introduction.",
    },
    {
      name: "Missing context",
      text: "The choice skips the background a new audience needs, such as who the researcher is or what the study was about.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Match the goal's words",
    steps: [
      "Why: look for because, so that or in order to, followed by the reason.",
      "How: look for by, or for the steps in order.",
      "Findings: look for found, showed or suggests, followed by a result.",
    ],
  },
  quiz: [
    {
      passage: `${INTRO}\n\n• Kofi Asante is an engineer.\n\n• Asante designs low-cost water filters.\n\n• His filters use sand and crushed charcoal.\n\n• In a 2024 test, one filter cleaned 20 liters of water an hour.`,
      text: `The student wants to introduce Asante and his work to an audience unfamiliar with him. ${ASK}`,
      choices: [
        "Asante's filters use sand and crushed charcoal.",
        "In a 2024 test, one filter cleaned 20 liters of water an hour.",
        "Asante tested one of his filters in 2024.",
        "Engineer Kofi Asante designs low-cost water filters made from sand and crushed charcoal.",
      ],
      right: 3,
      why: "The checklist for a new audience: who Asante is and what his work is. Only the choice that starts Engineer Kofi Asante gives both. Asante's filters and Asante tested both use his name without saying who he is, which is the **Missing context** trap. The 20 liters choice names no one and no project, so the choice misses who Asante is.",
      subject: "reading",
    },
    {
      passage: `${INTRO}\n\n• The Svalbard Global Seed Vault is in Norway, far north of the Arctic Circle.\n\n• It stores seeds of crops from around the world.\n\n• It was dug deep into a frozen mountain.\n\n• The frozen rock keeps the seeds cold even if the power fails.\n\n• Stored copies can help farmers replace crops lost to war or disaster.`,
      text: `The student wants to explain why the vault was built inside a frozen mountain. ${ASK}`,
      choices: [
        "The Svalbard Global Seed Vault, far north of the Arctic Circle in Norway, stores seeds of crops from around the world.",
        "Because frozen rock keeps seeds cold even if the power fails, the Svalbard vault was dug deep into a frozen mountain.",
        "The Svalbard vault was dug deep into a frozen mountain, and it stores seeds of crops from around the world.",
        "Seed copies stored in the Svalbard vault can help farmers replace crops lost to war or disaster.",
      ],
      right: 1,
      why: "The goal asks why the vault sits inside a frozen mountain, so the sentence must give a reason for that place. Only the sentence starting with because frozen rock keeps seeds cold links the reason to the mountain. The tempting choice about replacing lost crops tells why the vault exists, not why the vault is in a mountain: the **Wrong question** trap. The choice joining the mountain and the seeds gives no reason. The location choice never mentions the mountain.",
      subject: "reading",
    },
    {
      passage: `${INTRO}\n\n• In 2023, nutrition scientist Nora Feld studied breakfast and attention.\n\n• Her team tracked 200 students for one school term.\n\n• Students who ate breakfast scored higher on morning attention tests.`,
      text: "The student wants to present the study's findings. A student chose this sentence: In 2023, nutrition scientist Nora Feld tracked 200 students for one school term. Why is this choice wrong?",
      choices: [
        "It gives the study's method, but the goal asks for its findings.",
        "It never names the scientist who led the study.",
        "It uses a fact that is not in the notes.",
        "It states the finding but leaves out the year.",
      ],
      right: 0,
      why: "The sentence says how the study was done, tracking 200 students, but never what it found, so the sentence answers the **Wrong question**. A right answer would say students who ate breakfast scored higher. It does name Nora Feld. Every fact in it comes from the notes. It includes the year and gives no finding at all.",
      subject: "reading",
    },
    {
      passage: `${INTRO}\n\n• Some deserts have a hard, dark coating on their rocks called desert varnish.\n\n• Wind carries clay dust onto the rocks.\n\n• Over thousands of years, the clay and tiny amounts of metal harden into a thin, dark layer.\n\n• People long ago scratched pictures through the dark layer to the pale rock below.`,
      text: `The student wants to explain how desert varnish forms. ${ASK}`,
      choices: [
        "Desert varnish is a hard, dark coating found on rocks in some deserts.",
        "People long ago made pictures by scratching through desert varnish to the pale rock below.",
        "Desert varnish takes thousands of years to form and is often very thin.",
        "Desert varnish forms as clay dust and tiny amounts of metal harden on rocks over thousands of years.",
      ],
      right: 3,
      why: "How desert varnish forms asks for the steps: clay dust and metal gather on the rock and harden. Only the choice in which the dust and the metal harden tells those steps. The choice about a hard, dark coating says what desert varnish is, and the choice about thousands of years and a thin layer says how long the forming takes, so both fall into the **Wrong question** trap. The sentence about the pictures explains how the pictures were made, not the varnish.",
      subject: "reading",
    },
    {
      passage: `${INTRO}\n\n• Dana Whitlock is an animal behavior researcher who studies crows.\n\n• In 2024, she placed puzzle boxes holding food in 12 city parks.\n\n• Each box could be opened only by pulling a string.\n\n• Within two weeks, crows in 9 of the 12 parks had learned to open the boxes.`,
      text: `The student wants to present the study and its findings to an audience unfamiliar with Whitlock. ${ASK}`,
      choices: [
        "Whitlock found that crows in 9 of the 12 parks had learned to open the boxes within two weeks.",
        "In a 2024 study, animal behavior researcher Dana Whitlock found that crows in 9 of 12 city parks learned within two weeks to open puzzle boxes by pulling a string.",
        "Animal behavior researcher Dana Whitlock placed puzzle boxes holding food in 12 city parks in 2024.",
        "Crows are clever birds that live in many cities.",
      ],
      right: 1,
      why: "The checklist: who Whitlock is, the study, and its findings. Only one choice gives all three. The choice that starts Whitlock found states the finding but never says who Whitlock is or what the boxes are, which is the **Missing context** trap. The choice about placing puzzle boxes introduces her and the method but gives no result, so it is the **Missing part** trap. Clever city crows are not in the notes.",
      subject: "reading",
    },
  ],
};

export default lesson;
