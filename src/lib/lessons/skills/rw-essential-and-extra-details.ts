import type { Lesson } from "../types";

const STEM =
  "Which choice completes the text so that it conforms to the conventions of Standard English?";

const lesson: Lesson = {
  id: "rw-essential-and-extra-details",
  spot: "A name or describing phrase sits inside the sentence, and the choices differ only in the commas or parentheses around it.",
  rules: ["Extra: a mark on both sides", "Essential: no marks", "Label before a name: no marks"],
  figure: {
    kind: "sentence",
    parts: [
      { text: "The comet", role: "main" },
      { text: "first seen in 1910", role: "extra" },
      { text: "returned last year.", role: "main" },
    ],
    joints: [
      { after: 0, mark: ",", ok: true },
      { after: 1, mark: ",", ok: true },
    ],
  },
  strategy: {
    name: "Lift it out",
    steps: [
      "Find the name or phrase that might be extra.",
      "Lift it out and read what is left.",
      "Same meaning? It is extra: close it with the mark that opened it.",
      "It says which one, or it is a label before a name? No marks.",
    ],
  },
  tries: [
    {
      text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
      passage:
        "Dr. Amir Patel, the school's newest science ______ runs the robotics club on Tuesday afternoons.",
      choices: ["teacher,", "teacher", "teacher;", "teacher:"],
      right: 0,
      why: '"The school\'s newest science teacher" is extra information about Dr. Patel. A comma opens it, so a matching comma must close it. Leaving the second comma out is the **Lost second comma** trap.',
      twin: {
        text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
        passage:
          "The Willow Creek Bridge, the oldest covered bridge in the ______ draws visitors from all over the region each fall.",
        choices: ["county", "county;", "county:", "county,"],
        right: 3,
        why: '"The oldest covered bridge in the county" is extra information, opened by a comma after the bridge\'s name, so it needs a matching comma to close it. Without it, the sentence runs on, the **Lost second comma** trap.',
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
      why: "Student is a label that comes right before the name and works like a title, so no commas go around the name. Putting commas around it is the **Commas around a label** trap.",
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
        why: "Astronaut is a label that comes right before the name, like a title, so no commas go around the name and none goes before the verb. Commas around the name are the **Commas around a label** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Half pair",
      text: "An extra part opened with a parenthesis must close with a parenthesis, not a comma. Always look back to see which mark opened it.",
    },
    {
      name: "Commas around a label",
      text: "Biologist Lena Park studies ants. A title right before a name is part of the name. Biologist, Lena Park, studies ants is wrong.",
    },
    {
      name: "Lost second comma",
      text: "The extra part opens with a comma, then runs straight into the verb with no comma to close it. Read to the end of the extra part and close it there.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Read it without",
    steps: [
      "Put your finger over the part that might be extra.",
      "Read the sentence without it. If it still makes sense and says the same thing, the part is extra.",
      "If the sentence breaks, or you can no longer tell which one, the part is essential.",
    ],
  },
  quiz: [
    {
      passage:
        "Last spring, ______ opened a small bakery on Elm Street. By summer, the line for his cinnamon bread stretched around the block every Saturday morning.",
      text: STEM,
      choices: ["chef, Theo Grant,", "chef, Theo Grant", "chef Theo Grant,", "chef Theo Grant"],
      right: 3,
      why: "Lift out the name: Last spring, chef opened a small bakery. That breaks, so the name is essential. Chef is a label right before the name, so no marks at all. The pair of commas is the **Commas around a label** trap. The single comma after chef splits the label from the name, and the comma after Grant cuts the subject off from its verb, opened.",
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
        "The old lighthouse, the tallest building on the island rises sixty feet above the rocks. For a hundred years, ships steered by its beam through the narrow channel at night.",
      text: "A student wrote the first sentence above. What is wrong with its punctuation?",
      choices: [
        "The extra part opens with a comma but never closes, so a comma belongs after island.",
        "The comma after lighthouse should go, since a subject never takes marks.",
        "A semicolon belongs after island to show where the extra part ends.",
        "The part needs no commas at all, because it tells which lighthouse.",
      ],
      right: 0,
      why: "Lift out the tallest building on the island: The old lighthouse rises sixty feet. Same meaning, so the part is extra and needs a comma on both sides. The student made the Lost second comma mistake. Taking out the first comma leaves the extra part with no marks at all. A semicolon would cut the subject off from its verb. The part renames the lighthouse but does not pick it out from others.",
      subject: "reading",
    },
    {
      passage:
        "The town fair opened on Friday. <u>Farmer Eli Brooks</u> showed his prize pumpkin. The pumpkin <u>that won first place</u> weighed 900 pounds. His only daughter <u>a high school senior</u> grew it from seed. The judge <u>who weighed it</u> called it the largest she had seen.",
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
      why: "The extra part opened with a parenthesis, so a parenthesis must close it right after 1782. A comma there is the **Half pair** trap: it opens with one mark and closes with another. No mark leaves the parenthesis open forever. A parenthesis plus a comma closes the part but then puts a comma between the subject, building, and its verb, houses.",
      subject: "reading",
    },
  ],
};

export default lesson;
