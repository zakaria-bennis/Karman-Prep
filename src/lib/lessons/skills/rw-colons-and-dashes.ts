import type { Lesson } from "../types";

const STEM =
  "Which choice completes the text so that it conforms to the conventions of Standard English?";

const lesson: Lesson = {
  id: "rw-colons-and-dashes",
  spot: "The choices differ in the mark before a list or an explanation, or in the marks between the items of a list.",
  rules: [
    "Full sentence, then a colon or one dash",
    "No colon after such as or are",
    "Plain items: commas",
    "Commas inside items: semicolons",
  ],
  figure: {
    kind: "sentence",
    parts: [
      { text: "The recipe needs only three things", role: "main" },
      { text: "flour, water, and salt.", role: "item" },
    ],
    joints: [{ after: 0, mark: ":", ok: true }],
  },
  strategy: {
    name: "Before or between",
    steps: [
      "Find the blank: does the blank stand before a list or an explanation, or between two items?",
      "Before: read only the words in front of the blank. A full sentence takes a colon or one dash. Words that stop at such as, including or a verb take no mark.",
      "Between: look for a mark already printed between two other items, and use the same mark.",
      "No mark printed? Use semicolons if an item has a comma of its own, and commas if no item has one.",
    ],
  },
  tries: [
    {
      text: STEM,
      passage:
        "For the camping trip, each scout had to pack three ______ a flashlight, a sleeping bag, and a water bottle. The leaders checked every pack before the bus left.",
      choices: ["items;", "items", "items, such as:", "items:"],
      right: 3,
      why: '"Each scout had to pack three items" is a full sentence, and the list that follows spells out the items, so a colon fits. A semicolon cannot open a list, the **Semicolon before a list** trap, and "such as:" puts the colon in the middle of a phrase, the **Colon too soon** trap.',
      twin: {
        text: STEM,
        passage:
          "The bakery's new menu features two seasonal ______ pumpkin bread and apple pie. Both sell out by noon most days.",
        choices: ["treats:", "treats;", "treats, like:", "treats"],
        right: 0,
        why: '"The bakery\'s new menu features two seasonal treats" is a full sentence, and the two treats follow, so a colon fits. A semicolon cannot open a list, the **Semicolon before a list** trap, and "like:" puts the colon too soon, the **Colon too soon** trap.',
      },
    },
    {
      text: STEM,
      passage:
        "Volunteers at the river cleanup filled eleven bags with plastic ______ fishing line, and old tires. A local artist plans to turn the tires into planters.",
      choices: ["bottles;", "bottles:", "bottles,", "bottles"],
      right: 2,
      why: "The bags held three kinds of trash: plastic bottles, fishing line, and old tires. A comma already stands after line, and no item has a comma of its own, so a comma goes after bottles too. A semicolon does not match the comma after line, the **Mixed marks** trap. A colon would leave the words before the colon with only one of the three items. No mark runs bottles into fishing line.",
      twin: {
        text: STEM,
        passage:
          "The school garden now grows cherry ______ green beans, and three kinds of squash. Students sell the vegetables at a Friday market.",
        choices: ["tomatoes,", "tomatoes:", "tomatoes", "tomatoes;"],
        right: 0,
        why: "The garden grows three crops: cherry tomatoes, green beans, and squash. A comma already stands after beans, and no item has a comma of its own, so a comma goes after tomatoes too. A semicolon does not match the comma after beans, the **Mixed marks** trap. No mark runs tomatoes into green beans.",
      },
    },
    {
      text: STEM,
      passage:
        "The tour visits three cities: Austin, which is known for ______ Denver, which sits near the mountains; and Seattle, which is famous for its coffee.",
      choices: ["music;", "music,", "music", "music:"],
      right: 0,
      why: "Each city comes with a comma and a description, so semicolons separate the items. The semicolon after mountains shows the pattern. A comma after music would not match that semicolon, the **Mixed marks** trap. The colon after cities has already opened the list.",
      twin: {
        text: STEM,
        passage:
          "The club elected three officers: Ana, who will lead ______ Ben, who will keep the records; and Chloe, who will manage the money.",
        choices: ["meetings,", "meetings", "meetings;", "meetings:"],
        right: 2,
        why: "Each officer comes with a comma and a description, so semicolons separate the items, as the semicolon after records shows. A comma after meetings is the **Mixed marks** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Colon too soon",
      text: "Such as:, including:, are: and include: all put a colon before the sentence is finished. Cover what follows: if the words left behind cannot stand alone, take the colon out.",
    },
    {
      name: "Semicolon before a list",
      text: "A semicolon cannot open a list. A semicolon stands between two full sentences, or between items that have commas of their own.",
    },
    {
      name: "Mixed marks",
      text: "A comma between two items when a semicolon stands between two others, or the other way around. One list keeps one mark between its items.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Cover, then box",
    steps: [
      "For a mark before a list, cover everything after the blank. Do the words that are left make a complete sentence?",
      "If they leave you waiting, as in The kit has or The tools include, no colon goes there.",
      "For a mark inside a list, picture a box around each item, from its first word to its last.",
      "Make the marks between the boxes match.",
    ],
  },
  quiz: [
    {
      passage:
        "The festival's food tents serve dishes from around the <u>world</u> spicy noodles from Thailand, tamales from Mexico, and fresh flatbread from Ethiopia. The lines grow longest around noon.",
      text: "A writer wants to put a colon right after the underlined word. What should she check first?",
      choices: [
        "Whether the words before the mark could stand alone as a full sentence",
        "Whether the list after the mark has at least three items in it",
        "Whether a reader would pause after the word world when reading aloud",
        "Whether the words after the mark could stand alone as a full sentence",
      ],
      right: 0,
      why: "The first test for any colon is the words before the colon. Here, The festival's food tents serve dishes from around the world can stand alone, so a colon works before the list. The words after a colon do not have to stand alone. The number of items does not matter, since one item is enough. A pause when reading aloud is not a rule.",
      subject: "reading",
    },
    {
      passage:
        "Many desert animals stay underground during the hottest hours, such as: kangaroo rats, desert tortoises, and some kinds of lizards. They come out to feed after sunset.",
      text: "What is wrong with the punctuation in the first sentence?",
      choices: [
        "The comma before such as should be a colon instead.",
        "A semicolon should replace the colon, since a list follows.",
        "The comma after tortoises should be removed.",
        "A colon cannot come right after such as, so it should be removed.",
      ],
      right: 3,
      why: "Cover what follows the colon: Many desert animals stay underground during the hottest hours, such as. Those words leave you waiting, so the writer fell for the **Colon too soon** trap. Take the colon out. Moving the colon in front of such as would still leave a second colon after such as. A semicolon is the **Semicolon before a list** trap. The comma after tortoises is correct: a comma comes before the last item.",
      subject: "reading",
    },
    {
      passage:
        "Workers digging a new subway tunnel uncovered a single object from the Roman ______ a bronze lamp shaped like a sleeping dog. The lamp is now on display in the station above.",
      text: STEM,
      choices: ["city;", "city:", "city", "city. It was:"],
      right: 1,
      why: "Read the words before the blank: Workers digging a new subway tunnel uncovered a single object from the Roman city. That is a full sentence, and a bronze lamp names the object, so a colon fits. One item is enough after a colon. The semicolon is the **Semicolon before a list** trap, because a bronze lamp cannot stand alone. No mark runs the city into the lamp. It was stops at a verb, so a colon there is the **Colon too soon** trap.",
      subject: "reading",
    },
    {
      passage:
        "The bike race passes through Lyon, France; Turin, Italy, and Geneva, Switzerland. Riders cover more than 200 miles of steep mountain roads in just four days.",
      text: "A student wrote the first sentence above. What is wrong with its punctuation?",
      choices: [
        "A semicolon belongs after Lyon instead of after France.",
        "The semicolon after France should be a comma, to match the rest.",
        "A semicolon belongs after Italy, since the items have commas inside them.",
        "A colon belongs after through, since a list follows it.",
      ],
      right: 2,
      why: "Each item is a city and a country, with a comma inside. So semicolons must split the items, and the comma after Italy is the **Mixed marks** trap. Changing the semicolon after France to a comma would leave six names split by commas, and no one could tell where items end. A semicolon after Lyon would split a city from its country. A colon after through is the **Colon too soon** trap.",
      subject: "reading",
    },
    {
      passage:
        "The panel included three speakers: Rana Malik, a pilot who has flown cargo planes across the Arctic; Joel Okafor, an engineer who designs electric ______ Lucia Ferro, a doctor who treats patients in remote mountain towns.",
      text: STEM,
      choices: ["engines, and", "engines and", "engines; and,", "engines; and"],
      right: 3,
      why: "Each item is a name plus a description, with a comma inside. A semicolon splits the first two items, so a semicolon must come before the last item too, followed by and with no mark after and. A comma after engines is the **Mixed marks** trap. No mark at all runs Okafor's description into Ferro's name. A comma after and splits the word and from the item that and joins to the list.",
      subject: "reading",
    },
  ],
};

export default lesson;
