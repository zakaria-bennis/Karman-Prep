import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "rw-modifier-placement",
  spot: "The sentence opens with a describing phrase and a comma, such as <i>Built in 1888,</i> or <i>Hoping to win,</i> and the choices finish the sentence in different ways.",
  rules: [
    "Opening phrase, comma, then the noun it describes",
    "The chef's dishes is not the chef",
    "Naming the doer later is still wrong",
  ],
  figure: {
    kind: "sentence",
    parts: [
      { text: "Carved from a single block of oak", role: "modifier" },
      { text: "the canoe", role: "noun" },
      { text: "took three months to finish.", role: "other" },
    ],
    joints: [{ after: 0, mark: ",", ok: true }],
    link: { from: 0, to: 1, ok: true, label: "what was carved? the canoe" },
  },
  strategy: {
    name: "Doer after the comma",
    steps: [
      "Read the opening phrase and ask who or what it describes.",
      "That person or thing must come right after the comma.",
      "Cross out choices that put another noun first, even a possessive like the chef's.",
      "Read the whole sentence back to check that it makes sense.",
    ],
  },
  tries: [
    {
      text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
      passage:
        "The spelling bee lasted for eleven rounds. Having studied the dictionary every night for a year, ______",
      choices: [
        "Marcus's confidence never wavered.",
        "the hardest words did not trip up Marcus.",
        "every word was spelled correctly by Marcus.",
        "Marcus spelled every word correctly.",
      ],
      right: 3,
      why: "The opening phrase describes whoever studied, so Marcus himself must come right after the comma. Marcus's confidence did not study, the **Possessive dangler** trap, and the passive version puts the words first, the **Passive dodge** trap.",
      twin: {
        text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
        passage:
          "The new bridge connects the two halves of the city. Designed by a young engineer named Eva Ruiz, ______",
        choices: [
          "the bridge opened to traffic in 2015.",
          "Eva Ruiz used steel cables to hold up the road.",
          "the city held a parade when it opened.",
          "traffic began crossing it in 2015.",
        ],
        right: 0,
        why: "The opening phrase describes what was designed, so the bridge must come right after the comma. Eva Ruiz, the city and traffic were not designed by her, the **Wrong noun first** trap.",
      },
    },
    {
      text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
      passage:
        "The old lighthouse stands on a rocky point above the harbor. Painted red and white so ships could see it in fog, ______",
      choices: [
        "sailors could spot the lighthouse from miles away.",
        "the lighthouse could be seen from miles away.",
        "the lighthouse's beam guided ships for a century.",
        "the keepers climbed its stairs every night.",
      ],
      right: 1,
      why: "The opening phrase describes what was painted red and white, so the lighthouse must come right after the comma. Sailors and keepers were not painted, the **Wrong noun first** trap, and the beam is the **Possessive dangler** trap.",
      twin: {
        text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
        passage:
          "The park's oldest oak shades the whole playground. Planted by the town's founders in 1820, ______",
        choices: [
          "the founders chose a spot near the river.",
          "children have climbed its branches for generations.",
          "the oak's branches now reach over the swings.",
          "the oak now stands over eighty feet tall.",
        ],
        right: 3,
        why: "The opening phrase describes what was planted, so the oak must come right after the comma. The founders and the children were not planted, the **Wrong noun first** trap, and the oak's branches is the **Possessive dangler** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Wrong noun first",
      text: "The noun right after the comma is not the one the phrase describes. A phrase like that is a **dangling modifier**. The wrong noun is often one named in the phrase or in the sentence before.",
    },
    {
      name: "Possessive dangler",
      text: "Amira's pace puts pace after the comma, not Amira. A possessive is a describing word, so the noun it owns is the one the phrase now describes.",
    },
    {
      name: "Passive dodge",
      text: "A pace was kept by Amira names the right person, but too late. The doer has to come first, right after the comma.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Ask who is doing it",
    steps: [
      "Read the opening phrase and ask: who or what is doing this, or having this done?",
      "Say the answer out loud before you look at the choices.",
      "Check the first noun of each choice, and keep only the one that matches your answer.",
    ],
  },
  quiz: [
    {
      passage:
        "Ana's grandmother lives in a small mountain village, far from any post office, and she rarely sends mail. Wrapped in old newspaper and tied with string, ______",
      text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
      choices: [
        "the package arrived at Ana's door three weeks late.",
        "Ana opened the package with shaking hands.",
        "Ana's hands shook as she opened the package.",
        "three weeks passed before the package arrived.",
      ],
      right: 0,
      why: "Ask what was wrapped and tied: the package. So the package must come right after the comma, as in the package arrived at Ana's door. Ana opened the package is the **Wrong noun first** trap, since Ana was not wrapped in newspaper. Ana's hands is the Possessive dangler, which puts hands first. Three weeks passed puts weeks first, and weeks cannot be tied with string.",
      subject: "reading",
    },
    {
      passage:
        "The new science center opened downtown last month with hands-on exhibits about weather, space, and the human body. Hoping to see the planetarium show, ______",
      text: "The choices finish the sentence in four different ways. What should you do first?",
      choices: [
        "Pick the shortest choice, since short sentences are clearest.",
        "Pick the choice that names the planetarium right after the comma.",
        "Pick any choice that names the person somewhere in the sentence.",
        "Ask who is hoping, then find the choice that names them first.",
      ],
      right: 3,
      why: "Start with the opening phrase: someone is hoping to see the show, and only a person can hope. Then find the choice that names that person right after the comma. Picking the planetarium is the **Wrong noun first** trap, since a planetarium cannot hope. Naming the person anywhere is the Passive dodge, because the doer must come first. Length says nothing about where the modifier points.",
      subject: "reading",
    },
    {
      passage:
        "Dr. Reyes has spent twenty years studying the small lizards that live in the deserts of the Southwest. Known among scientists for her careful field notes, ______",
      text: "A student finished the sentence with Dr. Reyes's research has changed how scientists study lizards. Why is that choice wrong?",
      choices: [
        "It needs a comma after the word research.",
        "The noun after the comma is research, but the phrase describes Dr. Reyes.",
        "Known should be changed to knowing, so the phrase can describe the research.",
        "Dr. Reyes's should be written as Dr. Reyes' instead.",
      ],
      right: 1,
      why: "Ask who is known for careful field notes: Dr. Reyes. In the student's choice, the possessive Dr. Reyes's puts research right after the comma, so the phrase now describes the research. That is the Possessive dangler. A comma after research would split the subject from its verb. Changing known to knowing makes no sense. The spelling of the possessive is not the problem; either way, research is still the noun.",
      subject: "reading",
    },
    {
      text: "Which sentence places its describing phrase correctly?",
      choices: [
        "Barking at the mail carrier, the neighbors were woken by the dog.",
        "Barking at the mail carrier, the dog's noise woke the neighbors.",
        "Barking at the mail carrier, the dog woke the neighbors.",
        "Barking at the mail carrier, the neighbors heard the dog.",
      ],
      right: 2,
      why: "Ask who is barking: the dog. Only the dog woke the neighbors puts the dog right after the comma. The dog's noise is the tempting one, but it is the Possessive dangler: noise comes first, and noise does not bark. The neighbors heard the dog is the **Wrong noun first** trap. The neighbors were woken by the dog is the Passive dodge, which names the dog too late.",
      subject: "reading",
    },
    {
      passage:
        "Spiders catch their food in many different ways, and some never build a web at all. Unlike most spiders, which spin webs and wait for insects to fly into them, ______",
      text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
      choices: [
        "the jumping spider's hunting method is to leap onto prey from several body lengths away.",
        "insects are caught by the jumping spider in a single leap from several body lengths away.",
        "leaping onto prey from several body lengths away is how the jumping spider hunts.",
        "the jumping spider hunts by leaping onto prey from several body lengths away.",
      ],
      right: 3,
      why: "The opening phrase compares something to most spiders, so another spider must come right after the comma: the jumping spider hunts. The tempting jumping spider's hunting method is the Possessive dangler, which compares spiders to a method. Insects are caught by the jumping spider is the Passive dodge, and it compares spiders to insects. Leaping is how puts an action first, the **Wrong noun first** trap.",
      subject: "reading",
    },
  ],
};

export default lesson;
