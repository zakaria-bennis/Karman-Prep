// Made-up Reading and Writing questions, one for each layout, each explained as the bank does.
import { FIGURE_SPEC_VERSION } from "@/lib/figures/engine/spec";
import { lines, type LayoutSample } from "./sample";

export const word: LayoutSample = {
  title: "Word",
  subject: "reading",
  skill: "rw-precise-word-choice",
  text: "Which choice completes the text with the most logical and precise word or phrase?",
  extra: {
    passage:
      "On bare salt flats, where every direction looks the same, the desert ant finds its way home by counting its own steps and tracking the angle of the sun. The method is remarkably ______: after a trip of several hundred yards, the ant rarely misses its nest by more than a few inches.",
  },
  choices: ["gradual", "accurate", "familiar", "costly"],
  correct: "B",
  picked: "C",
  plain: lines(
    "What it asks: the word that best describes how well the ant's method works.",
    "",
    "1. Find the clue. After the colon, the text says the ant “rarely misses its nest by more than a few inches.”",
    "2. Say what the blank must mean. A method that almost never misses is exact, so the blank needs a word like “exact.”",
    "3. Match the meaning. Only “accurate” means coming very close to the target.",
    "",
    "The answer is “accurate”.",
    "",
    "Why the others are wrong:",
    "• “gradual”: this means slowly, step by step; the clue is about how close the ant gets, not how fast.",
    "• “familiar”: this means well known; nothing says who knows the method.",
    "• “costly”: the text never mentions what the method costs the ant.",
    "",
    "Tip: A colon often hands you the meaning of the blank. Read what comes after it first."
  ),
  parts: {
    v: 1,
    short: "An ant that almost never misses its nest has a method that is exact: accurate.",
    steps: [
      {
        title: "Find the clue",
        text: "The colon says an explanation is coming: the ant rarely misses its nest by more than a few inches.",
      },
      {
        title: "Say it yourself",
        text: "A method that almost never misses is exact. Hold on to that word before you look at the choices.",
      },
      { title: "Match it", text: "Accurate is the only choice that means exact." },
    ],
    marks: [{ quote: "rarely misses its nest by more than a few inches", step: 1 }],
    wrong: {
      A: "Means slowly; the clue is about how close",
      C: "Nothing says who knows the method",
      D: "The cost never comes up",
    },
    tip: "A colon often hands you the meaning of the blank. Read what comes after it first.",
  },
};

export const meaning: LayoutSample = {
  title: "Meaning",
  subject: "reading",
  skill: "rw-meaning-in-context",
  text: "As used in the text, what does the word “plain” most nearly mean?",
  extra: {
    passage:
      "Mrs. Aldous had never cared for speeches. When the council asked what the mill had cost the town, she set the ledger on the table, opened it to the last page, and let them read. The answer was plain to everyone in the room before she had said a word.",
  },
  choices: ["Unattractive", "Obvious", "Ordinary", "Flat"],
  correct: "B",
  picked: "C",
  plain: lines(
    "What it asks: what “plain” means in this sentence, not in general.",
    "",
    "1. Go back to the sentence. The answer was plain “to everyone in the room before she had said a word.”",
    "2. Put your own word in. If everyone saw it without being told, it was clear.",
    "3. Match it. “Obvious” means clear to everyone at once.",
    "",
    "The answer is “Obvious”.",
    "",
    "Why the others are wrong:",
    "• “Unattractive”: this is about looks, and an answer in a ledger has no looks.",
    "• “Ordinary”: this is a common meaning of the word, but it does not explain why nobody needed telling.",
    "• “Flat”: this describes land, not an answer.",
    "",
    "Tip: The most common meaning is usually the trap. Put each choice back into the sentence."
  ),
};

export const reading: LayoutSample = {
  title: "Reading",
  subject: "reading",
  skill: "rw-main-idea",
  text: "Which choice best states the main idea of the text?",
  extra: {
    passage:
      "Lichens take in water and minerals straight from the air. Because they have no roots to filter what they absorb, many kinds die off where the air carries soot or sulfur. An ecologist walking a city block can count which lichens still grow on the trees and, from that count alone, give a fair estimate of how polluted the air there has been.",
  },
  choices: [
    "Lichens grow faster in cities than they do in forests.",
    "The lichens in a place can show how clean its air is.",
    "Lichens would do better if they had roots.",
    "Ecologists have only begun to study city trees.",
  ],
  correct: "B",
  picked: "C",
  plain: lines(
    "What it asks: the one idea the whole text builds toward.",
    "",
    "1. Follow the first half. Lichens absorb whatever is in the air, so “many kinds die off where the air carries soot or sulfur.”",
    "2. See where it ends. Counting them gives “a fair estimate of how polluted the air there has been.”",
    "3. Put the two together. Which lichens live in a place tells you how clean the air is.",
    "",
    "The answer is “The lichens in a place can show how clean its air is.”",
    "",
    "Why the others are wrong:",
    "• “Lichens grow faster in cities…”: the text says many kinds die in dirty city air.",
    "• “Lichens would do better if they had roots.”: roots explain why lichens are sensitive; the text never says they need them.",
    "• “Ecologists have only begun…”: nothing in the text says how long anyone has studied city trees.",
    "",
    "Tip: A main idea has to cover the end of the text as well as the start."
  ),
};

export const evidence: LayoutSample = {
  title: "Evidence",
  subject: "reading",
  skill: "rw-evidence-from-a-text",
  text: "“The Orchard Wall” is a 1911 short story by Ines Farrow. In the story, Thomas is shown to be unwilling to admit that he misses his brother. Which quotation from “The Orchard Wall” most effectively illustrates the claim?",
  choices: [
    "“Thomas pruned the pear trees on Mondays, as his father had done, and swept the path on Tuesdays.”",
    "“He told the postman he had no use for letters, then stood at the gate until the cart was out of sight.”",
    "“The two boys had built the wall in one summer, and it had leaned a little ever since.”",
    "“‘He writes well,’ Thomas said, and he read the letter aloud to anyone who would sit still.”",
  ],
  correct: "B",
  picked: "C",
  plain: lines(
    "What it asks: the quotation that shows both halves of the claim: he misses his brother, and he will not admit it.",
    "",
    "1. Split the claim in two. One part is missing the brother. The other is refusing to say so.",
    "2. Look for both in one quotation. He says he has “no use for letters,” which is the refusing. Then he watches the cart until it is gone, which is the missing.",
    "",
    "The answer is “He told the postman he had no use for letters…”.",
    "",
    "Why the others are wrong:",
    "• “Thomas pruned the pear trees…”: this shows his habits and says nothing about his brother.",
    "• “The two boys had built the wall…”: this mentions the brother but shows no feeling and nothing hidden.",
    "• “‘He writes well,’ Thomas said…”: here he is open and proud, which is the opposite of unwilling.",
    "",
    "Tip: When a claim has two parts, a quotation that shows only one of them is wrong."
  ),
};

export const texts: LayoutSample = {
  title: "Two texts",
  subject: "reading",
  skill: "rw-responding-across-texts",
  text: "Based on the texts, how would the author of Text 2 most likely respond to the claim in Text 1 about the painted caves at Orsa?",
  extra: {
    passage_a:
      "The paintings in the caves at Orsa sit deep underground, far from any place where people lived. No one would crawl through half a mile of wet stone to decorate a wall for fun. The paintings must have been part of a ritual.",
    passage_b:
      "We know that children were in the Orsa caves, because their small footprints cross the floor beneath the paintings. The prints circle, double back and slide through the mud. Whatever adults did there, some of the people in those caves were playing.",
  },
  choices: [
    "By agreeing that the paintings were made only for a ritual",
    "By pointing out that the footprints suggest the caves were also a place for play",
    "By arguing that the paintings are not as old as they seem",
    "By claiming that adults never went into the caves",
  ],
  correct: "B",
  picked: "D",
  plain: lines(
    "What it asks: what the second author would say back to the first.",
    "",
    "1. Name the first claim. Text 1 says the caves were for ritual, because “no one would crawl through half a mile of wet stone” for fun.",
    "2. Name the second view. Text 2 says children's footprints “circle, double back and slide through the mud,” so some people were playing.",
    "3. Put them face to face. The second author would not deny the ritual, but would say play happened there too.",
    "",
    "The answer is “By pointing out that the footprints suggest the caves were also a place for play”.",
    "",
    "Why the others are wrong:",
    "• “By agreeing that the paintings were made only for a ritual”: the second author gives evidence of something else going on.",
    "• “By arguing that the paintings are not as old as they seem”: neither text discusses their age.",
    "• “By claiming that adults never went into the caves”: too strong. The second author leaves room for what adults did.",
    "",
    "Tip: Say each author's view in one short line before you read the choices."
  ),
  parts: {
    v: 1,
    short:
      "The second author would add to the first: the footprints show that some people came to play.",
    ideas: {
      first: "The caves were for ritual, since nobody would go that deep for fun.",
      link: "Yes, but",
      second: "Children's footprints slide and circle there. Someone was playing.",
    },
    steps: [
      {
        title: "Name the first claim",
        text: "The caves were for ritual, because no one would crawl that far for fun.",
      },
      {
        title: "Name the second view",
        text: "Children's footprints circle and slide through the mud, so some people were playing.",
      },
      {
        title: "Put them face to face",
        text: "The second author never denies the ritual. They would say play happened there too.",
      },
    ],
    marks: [
      { quote: "No one would crawl through half a mile of wet stone", step: 1 },
      { quote: "circle, double back and slide through the mud", step: 2 },
    ],
    wrong: {
      A: "The footprints show something else",
      C: "Neither text gives an age",
      D: "Too strong: adults may have been there",
    },
  },
};

const REEF = {
  header_row: ["Site", "Fish species, 2005", "Fish species, 2020"],
  rows: [
    ["Harrow Bay", "41", "62"],
    ["Tern Point", "38", "37"],
    ["Low Shoal", "44", "29"],
  ],
};

export const data: LayoutSample = {
  title: "Table",
  subject: "reading",
  skill: "rw-reading-tables",
  text: "Which choice most effectively uses data from the table to complete the example?",
  extra: {
    passage:
      "In 2006, fishing was banned at Harrow Bay but not at the two sites nearest to it. A marine biologist claims that the ban let the number of fish species there recover. For example, ______",
    figure_kind: "table",
    figure_table_data: REEF,
  },
  choices: [
    "Low Shoal had more fish species than Harrow Bay in 2005.",
    "between 2005 and 2020 the count at Harrow Bay rose from 41 to 62, while at Tern Point it hardly changed.",
    "Tern Point had 37 fish species in 2020.",
    "all three sites had more than 25 fish species in both years.",
  ],
  correct: "B",
  picked: "A",
  plain: lines(
    "What it asks: the numbers that show the ban made a difference at Harrow Bay.",
    "",
    "1. Say what the claim needs. It needs a rise at Harrow Bay, and no such rise where fishing went on.",
    "2. Read Harrow Bay across. The count goes from 41 to 62.",
    "3. Compare a site with no ban. Tern Point goes from 38 to 37, which is almost no change.",
    "",
    "The answer is “between 2005 and 2020 the count at Harrow Bay rose from 41 to 62…”.",
    "",
    "Why the others are wrong:",
    "• “Low Shoal had more fish species…”: true, but it is about 2005, before the ban.",
    "• “Tern Point had 37 fish species in 2020.”: true, but one number alone shows no change at all.",
    "• “all three sites had more than 25…”: true, but it treats the banned site and the others the same.",
    "",
    "Tip: Every choice can be true to the table. Only one of them proves the claim."
  ),
  parts: {
    v: 1,
    short:
      "The ban worked if species rose at Harrow Bay and did not rise where people kept fishing.",
    steps: [
      {
        title: "Say what the claim needs",
        text: "A rise at Harrow Bay, and no such rise where fishing went on.",
      },
      { title: "Read Harrow Bay across", text: "The count goes from 41 to 62." },
      {
        title: "Compare a site with no ban",
        text: "Tern Point goes from 38 to 37, which is almost no change.",
      },
    ],
    marks: [{ quote: "the ban let the number of fish species there recover", step: 1 }],
    data: [
      { row: "Harrow Bay", column: "Fish species, 2005", value: "41", step: 2 },
      { row: "Harrow Bay", column: "Fish species, 2020", value: "62", step: 2 },
      { row: "Tern Point", column: "Fish species, 2005", value: "38", step: 3 },
      { row: "Tern Point", column: "Fish species, 2020", value: "37", step: 3 },
    ],
    wrong: {
      A: "True, but from before the ban",
      C: "One number shows no change",
      D: "Treats all three sites the same",
    },
    tip: "Every choice can be true to the table. Only one of them proves the claim.",
  },
};

export const bars: LayoutSample = {
  title: "Graph",
  subject: "reading",
  skill: "rw-reading-graphs",
  text: "Which choice best describes data from the graph that support the researcher's conclusion?",
  extra: {
    passage:
      "A researcher asked students at four schools whether they walk to school, before and after a new footbridge opened near Dell School. She concluded that the bridge changed how students at Dell get to school, not how students travel in general.",
    figure_spec: {
      version: FIGURE_SPEC_VERSION,
      type: "bar",
      title: "Students who walk to school",
      frame: {
        x: [0, 4],
        y: [0, 60],
        step: 10,
        xLabel: "School",
        yLabel: "Percent of students",
        categories: ["Ames", "Birch", "Dell", "Ford"],
      },
      parts: [
        { kind: "series", id: "s1", seriesKind: "bar", values: [30, 22, 18, 40] },
        { kind: "series", id: "s2", seriesKind: "bar", values: [31, 22, 47, 39] },
      ],
      labels: [
        { text: "Before", on: "s1" },
        { text: "After", on: "s2" },
      ],
      marks: [],
    },
  },
  choices: [
    "Ford had the largest share of students who walked before the bridge opened.",
    "Walking rose from 18 to 47 percent at Dell and barely moved at the other schools.",
    "More than 20 percent of students at Ames walked in both surveys.",
    "Fewer students walked at Birch than at Ames.",
  ],
  correct: "B",
  picked: "A",
  plain: lines(
    "What it asks: the numbers that show a change at Dell and nowhere else.",
    "",
    "1. Say what the conclusion needs. Dell must change, and the other schools must not.",
    "2. Read Dell. Its bars go from 18 to 47.",
    "3. Read another school. Ames goes from 30 to 31, and the rest barely move either.",
    "",
    "The answer is “Walking rose from 18 to 47 percent at Dell and barely moved at the other schools.”",
    "",
    "Why the others are wrong:",
    "• “Ford had the largest share…”: true, but it is only the survey from before the bridge.",
    "• “More than 20 percent of students at Ames…”: true, but it says nothing about Dell.",
    "• “Fewer students walked at Birch than at Ames.”: true, but the bridge is not near either school.",
    "",
    "Tip: “Not in general” means you need the schools where nothing happened too."
  ),
};

export const boundaries: LayoutSample = {
  title: "Grammar",
  subject: "reading",
  skill: "rw-sentence-boundaries",
  text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
  extra: {
    passage:
      "The first lamp at Perrin Rock was a simple thing. It burned whale ______ refilled it every four hours through the night.",
  },
  choices: ["oil, keepers", "oil; keepers", "oil keepers", "oil, and, keepers"],
  correct: "B",
  picked: "A",
  plain: lines(
    "Rule: A semicolon joins two complete sentences.",
    "",
    "Test: Cover the mark and read each side alone. If both sides can stand as a sentence, a semicolon or a period works, and a comma does not.",
    "",
    "This sentence: “It burned whale oil” can stand alone. “Keepers refilled it every four hours through the night” can stand alone too. So the semicolon fits.",
    "",
    "The answer is “oil; keepers”.",
    "",
    "Why the others are wrong:",
    "• “oil, keepers”: a comma alone cannot join two complete sentences.",
    "• “oil keepers”: with nothing between them, the two sentences run together.",
    "• “oil, and, keepers”: the second comma cuts “and” off from the sentence it starts.",
    "",
    "Tip: Find the verb on each side first. Two subjects with two verbs mean two sentences."
  ),
};

export const agreement: LayoutSample = {
  title: "Verb",
  subject: "reading",
  skill: "rw-subject-verb-agreement",
  text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
  extra: {
    passage:
      "The collection of glass flowers at the Hallam Museum, made by a father and son over fifty years, ______ more than four thousand models, some of them smaller than a fingernail.",
  },
  choices: ["include", "includes", "have included", "are including"],
  correct: "B",
  picked: "A",
  plain: lines(
    "Rule: A verb agrees with its subject, not with the nearest noun.",
    "",
    "Test: Cross out everything between the subject and the verb, then read what is left.",
    "",
    "This sentence: What is left is “the collection … more than four thousand models.” One collection is singular, so it includes them.",
    "",
    "The answer is “includes”.",
    "",
    "Why the others are wrong:",
    "• “include”: this matches flowers, but the flowers are not the subject.",
    "• “have included”: this is plural too, and one collection has.",
    "• “are including”: plural again, and nothing is happening right now.",
    "",
    "Tip: Words after “of” are almost never the subject."
  ),
};

export const transition: LayoutSample = {
  title: "Transition",
  subject: "reading",
  skill: "rw-transitions-contrast",
  text: "Which choice completes the text with the most logical transition?",
  extra: {
    passage:
      "For decades, engineers assumed that the old stone bridge at Varra was held together by its mortar. ______ when a flood washed all of the mortar out in 1987, the bridge did not move an inch.",
  },
  choices: ["For example,", "However,", "Therefore,", "Similarly,"],
  correct: "B",
  picked: "C",
  plain: lines(
    "What it asks: how the second sentence follows from the first.",
    "",
    "1. Name the link. The first sentence says the mortar held the bridge up; the second says the bridge stood without it. The second goes against the first.",
    "2. Find a word for that link. “However,” turns against what came before.",
    "",
    "The answer is “However,”.",
    "",
    "Why the others are wrong:",
    "• “For example,”: the flood is not an example of the belief; it proves the belief wrong.",
    "• “Therefore,”: the bridge standing is not a result of what engineers assumed.",
    "• “Similarly,”: the two sentences disagree, so nothing is alike.",
    "",
    "Tip: Name the link in your own word before you look at the choices."
  ),
};

export const notes: LayoutSample = {
  title: "Notes",
  subject: "reading",
  skill: "rw-notes-similarities-and-differences",
  text: lines(
    "While researching a topic, a student has taken the following notes:",
    "",
    "• The tin whistle and the bansuri are both wind instruments.",
    "• The tin whistle is made of metal and has six finger holes.",
    "• It is common in Irish folk music.",
    "• The bansuri is made from a single piece of bamboo and has six or seven finger holes.",
    "• It is common in North Indian classical music.",
    "",
    "The student wants to emphasize a difference in what the two instruments are made of. Which choice most effectively uses relevant information from the notes to accomplish this goal?"
  ),
  choices: [
    "The tin whistle and the bansuri are both wind instruments with finger holes.",
    "While the tin whistle is made of metal, the bansuri is made from a single piece of bamboo.",
    "The bansuri, which has six or seven finger holes, is common in North Indian classical music.",
    "The tin whistle is heard in Irish folk music, but the bansuri is heard in North Indian classical music.",
  ],
  correct: "B",
  picked: "D",
  plain: lines(
    "What it asks: the choice that does exactly what the student wants.",
    "",
    "1. Read the goal first. It asks for a difference, and only in what the instruments are made of.",
    "2. Pick the notes that serve it. One says metal and one says bamboo. The rest are about holes and music.",
    "3. Find the choice with both. It names both materials and sets them against each other with “while.”",
    "",
    "The answer is “While the tin whistle is made of metal, the bansuri is made from a single piece of bamboo.”",
    "",
    "Why the others are wrong:",
    "• “The tin whistle and the bansuri are both wind instruments…”: this is something they share, not a difference.",
    "• “The bansuri, which has six or seven…”: this is about one instrument only.",
    "• “The tin whistle is heard in Irish folk music…”: a real difference, but in where they are played, not what they are made of.",
    "",
    "Tip: All four choices are true to the notes. Judge them only by the goal."
  ),
};
