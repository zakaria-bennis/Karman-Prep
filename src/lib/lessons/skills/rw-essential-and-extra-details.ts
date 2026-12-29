import type { Lesson } from "../types";

const STEM =
  "Which choice completes the text so that it conforms to the conventions of Standard English?";

const lesson: Lesson = {
  id: "rw-essential-and-extra-details",
  spot: "The choices differ only in the commas, dashes or parentheses around a name or a describing phrase, or in the mark after an opening part.",
  rules: [
    "Nonessential (extra): the same mark on both sides",
    "Essential (needed): no marks",
    "Opening part, comma, main sentence",
  ],
  figure: {
    kind: "sentence",
    parts: [
      { text: "Halley's Comet", role: "main" },
      { text: "last seen in 1986", role: "extra" },
      { text: "will return in 2061.", role: "main" },
    ],
    joints: [
      { after: 0, mark: ",", ok: true },
      { after: 1, mark: ",", ok: true },
    ],
  },
  strategy: {
    name: "Lift it out",
    steps: [
      "Find the name or phrase that might be extra, and lift the words out.",
      "Is a full sentence left, and do you still know who or which one? The words are extra: put the same mark on both sides.",
      "If one answer is no, the words are needed: no marks.",
      "Does the sentence open with a part that cannot stand alone? Put one comma where the main sentence begins.",
    ],
  },
  tries: [
    {
      text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
      passage:
        "Dr. Amir Patel, the school's newest science ______ runs the robotics club on Tuesday afternoons.",
      choices: ["teacher,", "teacher", "teacher;", "teacher:"],
      right: 0,
      why: '"The school\'s newest science teacher" is extra information about Dr. Patel. A comma opens it, so a matching comma must close it. Leaving the second comma out is the **Half pair** trap.',
      twin: {
        text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
        passage:
          "The Willow Creek Bridge—the oldest covered bridge in the ______ draws visitors from all over the region each fall.",
        choices: ["county", "county,", "county—", "county;"],
        right: 2,
        why: '"The oldest covered bridge in the county" is extra information, opened by a dash after the bridge\'s name, so a matching dash must close it. A comma does not match the dash, and leaving the second mark out is the **Half pair** trap.',
      },
    },
    {
      text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
      passage: "Last spring, ______ won the state science fair with a project on clean water.",
      choices: [
        "student, Maya Chen,",
        "student Maya Chen",
        "student, Maya Chen",
        "student Maya Chen,",
      ],
      right: 1,
      why: "Lift the name out: Last spring, student won the state science fair. The sentence breaks, so the name is needed and takes no marks. Student is a label with no a, the or my in front, and the label works like a title. Putting commas around the name is the **Commas around a label** trap.",
      twin: {
        text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
        passage: "In 1969, ______ became the first person to walk on the Moon.",
        choices: [
          "astronaut, Neil Armstrong,",
          "astronaut, Neil Armstrong",
          "astronaut Neil Armstrong,",
          "astronaut Neil Armstrong",
        ],
        right: 3,
        why: "Lift the name out: In 1969, astronaut became the first person to walk on the Moon. The sentence breaks, so the name is needed and takes no marks. Commas around the name are the **Commas around a label** trap. One comma after Armstrong would split the subject from its verb, became.",
      },
    },
    {
      text: STEM,
      passage:
        "Although the trail to the waterfall is steep and ______ hundreds of hikers make the climb every weekend in the summer.",
      choices: ["rocky;", "rocky.", "rocky, and", "rocky,"],
      right: 3,
      why: "Although the trail to the waterfall is steep and rocky cannot stand alone. The main sentence begins at hundreds of hikers, so one comma goes just before those words. A semicolon or a period is the **Cut-off opening** trap. With and, the although part would have no main sentence to lean on.",
      twin: {
        text: STEM,
        passage:
          "When the power went out during the ______ the students finished the test by the light of the windows.",
        choices: ["storm,", "storm;", "storm.", "storm, and"],
        right: 0,
        why: "When the power went out during the storm cannot stand alone. The main sentence begins at the students finished, so one comma goes just before those words. A semicolon or a period is the **Cut-off opening** trap. With and, the when part would have no main sentence to lean on.",
      },
    },
  ],
  traps: [
    {
      name: "Half pair",
      text: "One mark opens the extra part, and the matching mark is missing or of another kind. Look back at the mark that opened the extra part, then close with the same one.",
    },
    {
      name: "Commas around a label",
      text: "Biologist Lena Park studies ants. A job title with no a, the or my in front needs the name, so no commas. Biologist, Lena Park, studies ants is wrong.",
    },
    {
      name: "Cut-off opening",
      text: "A period or a semicolon after an opening part such as Although the bus was late. The opening part cannot stand alone, so a comma follows.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Read the sentence without",
    steps: [
      "Put your finger over the words that might be extra, and read the rest.",
      "Ask two questions. Is the rest a full sentence? Do you still know who or which one?",
      "Two times yes: the words are extra. One no: the words are needed.",
      "Before a name, ask whether the label fits only one person. Our town's mayor fits one, so the name is extra. The painter fits many, so the name is needed.",
    ],
  },
  quiz: [
    {
      passage:
        "The island's first ______ sold honey from a wooden cart beside the ferry dock. Some of her hives still stand in the meadow above the harbor.",
      text: STEM,
      choices: [
        "beekeeper, Greta Lund,",
        "beekeeper, Greta Lund",
        "beekeeper Greta Lund,",
        "beekeeper Greta Lund",
      ],
      right: 0,
      why: "Lift out the name: The island's first beekeeper sold honey. A full sentence is left, and only one person can be the island's first beekeeper, so you still know who. The name is extra and needs a comma on both sides. One comma alone is the **Half pair** trap. No commas would be right for a label that fits many people, such as beekeeper with no words in front.",
      subject: "reading",
    },
    {
      passage:
        "The scientist <u>who first described the glass frog</u> spent months in the cloud forests of Ecuador. She recorded its calls at night, when the tiny frogs gather on leaves above streams.",
      text: "A student is not sure whether the underlined part needs commas. What should she do first?",
      choices: [
        "Put commas around it, since it adds a detail about the scientist",
        "Put a comma after it, where a reader would pause before the verb",
        "Lift it out and see whether the sentence still says which scientist",
        "Check whether the part is longer than four or five words",
      ],
      right: 2,
      why: "Start by lifting the part out. Without it, the sentence says only the scientist spent months in Ecuador, and you no longer know which scientist. So the part is essential and needs no commas. Putting commas around it treats every detail as extra. A lone comma before the verb splits the subject from its verb. Length does not decide it: a long part can be essential.",
      subject: "reading",
    },
    {
      passage:
        "The town fair opened on Friday. <u>Farmer Eli Brooks</u> showed his prize pumpkin. The pumpkin <u>that won first place</u> weighed 900 pounds. His only daughter <u>a high school senior</u> grew it from seed. Of the three judges, the one <u>who weighed it</u> called it the largest she had seen.",
      text: "Which underlined part should have commas around it?",
      choices: [
        "Farmer Eli Brooks",
        "that won first place",
        "a high school senior",
        "who weighed it",
      ],
      right: 2,
      why: "Lift out each part. His only daughter grew it from seed still works and means the same, so a high school senior is extra and needs commas. Farmer is a label right before a name, so adding commas there is the **Commas around a label** trap. Without that won first place or who weighed it, you cannot tell which pumpkin or which judge, so both are essential.",
      subject: "reading",
    },
    {
      passage:
        "The town's oldest building (a stone mill built in ______ now houses a small museum of farm tools. Each fall, volunteers grind corn there the old way, using a wheel turned by the creek.",
      text: STEM,
      choices: ["1782,", "1782)", "1782", "1782),"],
      right: 1,
      why: "The extra part opened with a parenthesis, so a parenthesis must close it right after 1782. A comma there is the **Half pair** trap: the extra part would open with one mark and close with another. No mark leaves the parenthesis open forever. A parenthesis plus a comma closes the part but then puts a comma between the subject, building, and its verb, houses.",
      subject: "reading",
    },
    {
      passage:
        "When engineers first tested the bridge design in a wind tunnel, using a model built at one-fiftieth of its real ______ they found that strong gusts made the deck twist, so they added steel beams to stiffen it.",
      text: STEM,
      choices: ["size,", "size;", "size.", "size, and"],
      right: 0,
      why: "The main sentence begins at they found that strong gusts made the deck twist. Everything before those words, from When engineers to its real size, is one long opening part that cannot stand alone, even with the comma before using. One comma ends the opening part. The semicolon and the period are the **Cut-off opening** trap. With and, the when part would have no main sentence to lean on.",
      subject: "reading",
    },
  ],
};

export default lesson;
