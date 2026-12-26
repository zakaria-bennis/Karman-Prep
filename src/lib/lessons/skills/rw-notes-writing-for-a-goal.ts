import type { Lesson } from "../types";

const NOTES = "While researching a topic, a student has taken these notes:";
const ASK =
  "Which choice most effectively uses relevant information from the notes to accomplish this goal?";

const lesson: Lesson = {
  id: "rw-notes-writing-for-a-goal",
  spot: "A list of notes, then a question that starts with The student wants to and asks for one fact: where, when, what, how many, how big or in what order.",
  rules: [
    "Turn the goal into a question",
    "One note answers the question",
    "How many = the number itself",
    "Emphasize = the main point",
  ],
  figure: {
    kind: "notes",
    goal: "Emphasize how far the Arctic tern travels each year.",
    notes: [
      "The Arctic tern is a small seabird.",
      "It weighs about 100 grams.",
      "It flies from the Arctic to Antarctica and back every year.",
      "The round trip is about 70,000 kilometers.",
      "It eats mostly small fish.",
    ],
    pick: [2, 3],
  },
  strategy: {
    name: "Goal first, notes last",
    steps: [
      "Read the goal and turn the goal into a question: where, when, what, how many?",
      "If the goal has two parts, make two questions.",
      "Test each choice: does the sentence answer the question, exactly and as the main point?",
      "Use the notes last, to check that the fact belongs to the right event or thing.",
    ],
  },
  tries: [
    {
      text: "The student wants to emphasize how fast a hummingbird's heart can beat. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
      passage:
        "While researching a topic, a student has taken these notes:\n\n· The ruby-throated hummingbird weighs about as much as a penny.\n\n· Its heart can beat over 1,000 times a minute while it flies.\n\n· It drinks nectar from tube-shaped flowers.\n\n· It spends winters in Central America.",
      choices: [
        "The ruby-throated hummingbird drinks nectar and spends winters in Central America.",
        "The ruby-throated hummingbird, which weighs about as much as a penny, drinks nectar from tube-shaped flowers.",
        "Weighing about as much as a penny, the ruby-throated hummingbird spends its winters in Central America.",
        "While it flies, a ruby-throated hummingbird's heart can beat over 1,000 times a minute.",
      ],
      right: 3,
      why: "Only the last choice is about the heartbeat, which is the goal. The others are true and come from the notes, but they are about food, weight or winter, the **Wrong question** trap.",
      twin: {
        text: "The student wants to emphasize how long a Greenland shark can live. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
        passage:
          "While researching a topic, a student has taken these notes:\n\n· The Greenland shark lives in cold, deep Arctic waters.\n\n· It swims at less than 2 miles per hour.\n\n· Scientists estimate that some live for more than 250 years.\n\n· It can grow over 20 feet long.",
        choices: [
          "Scientists estimate that some Greenland sharks live for more than 250 years.",
          "The Greenland shark swims at less than 2 miles per hour in cold, deep Arctic waters.",
          "The Greenland shark can grow over 20 feet long.",
          "A slow swimmer, the Greenland shark can grow over 20 feet long.",
        ],
        right: 0,
        why: "The goal is how long the shark lives, and only the first choice gives its life span. The other choices are true, but they are about speed and size, the **Wrong question** trap.",
      },
    },
    {
      text: "The student wants to specify where the museum's oldest canoe was found. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
      passage:
        "While researching a topic, a student has taken these notes:\n\n· The Harlan Museum in Duluth owns six wooden canoes.\n\n· The oldest canoe is about 900 years old.\n\n· In 1958, a fisher found the oldest canoe in the mud of Lake Tamsin.\n\n· Experts in Chicago restored the canoe.",
      choices: [
        "The oldest canoe in the Harlan Museum, found in 1958, is about 900 years old.",
        "The Harlan Museum's oldest canoe was found in the mud of Lake Tamsin.",
        "Experts in Chicago restored the Harlan Museum's oldest canoe.",
        "The oldest of the six wooden canoes is in the Harlan Museum in Duluth.",
      ],
      right: 1,
      why: "The question is where the canoe was found, and the answer is the mud of Lake Tamsin. The first choice tells when the canoe was found, not where. Chicago and Duluth are places too, but the canoe was restored in one and is kept in the other, the **Wrong question** trap.",
      twin: {
        text: "The student wants to specify where Ilse Brandt learned to make violins. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
        passage:
          "While researching a topic, a student has taken these notes:\n\n· Violin maker Ilse Brandt was born in Oslo.\n\n· Brandt learned her craft in the Italian city of Cremona.\n\n· In 1975, she opened a workshop in Boston.\n\n· Musicians in more than 20 countries play her violins.",
        choices: [
          "Violin maker Ilse Brandt, who was born in Oslo, opened her workshop in 1975.",
          "Ilse Brandt's violins are played by musicians in more than 20 countries.",
          "After learning her craft, Ilse Brandt opened a workshop in Boston.",
          "Ilse Brandt learned to make violins in the Italian city of Cremona.",
        ],
        right: 3,
        why: "The question is where Brandt learned, and the answer is Cremona. Oslo is where she was born and Boston is where she opened her workshop, the **Wrong question** trap.",
      },
    },
    {
      text: "The student wants to specify how many of the new trees survived. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
      passage:
        "While researching a topic, a student has taken these notes:\n\n· In 2019, the city of Calder planted 1,200 oak and maple trees along its streets.\n\n· Volunteers watered the trees every week.\n\n· In 2022, workers counted the trees again.\n\n· They found that 1,050 of the trees were alive.",
      choices: [
        "In 2019, the city of Calder planted 1,200 oak and maple trees along its streets.",
        "Three years after the city of Calder planted 1,200 trees, 1,050 of the trees were alive.",
        "Volunteers in Calder watered the city's 1,200 new trees every week.",
        "Most of the oak and maple trees that Calder planted in 2019 were alive three years later.",
      ],
      right: 1,
      why: "How many asks for a number, and the number of trees that survived is 1,050. Most of the trees is true but gives no number, the **Vague for exact** trap. The number 1,200 counts the trees that were planted, not the trees that survived, the **Wrong question** trap.",
      twin: {
        text: "The student wants to specify how far the balloon flew on its longest flight. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
        passage:
          "While researching a topic, a student has taken these notes:\n\n· The balloon <i>Marigold</i> made nine flights in 2021.\n\n· Its first flight covered 12 kilometers.\n\n· Its longest flight covered 640 kilometers.\n\n· The longest flight lasted 19 hours.",
        choices: [
          "On its longest flight, the balloon <i>Marigold</i> stayed in the air for 19 hours.",
          "The balloon <i>Marigold</i> flew a great distance on the longest of its nine flights.",
          "The balloon <i>Marigold</i> flew 640 kilometers on its longest flight.",
          "On the first of its nine flights, the balloon <i>Marigold</i> flew 12 kilometers.",
        ],
        right: 2,
        why: "How far asks for a distance, and the longest flight covered 640 kilometers. A great distance gives no number, the **Vague for exact** trap. The 19 hours tell how long the flight lasted, and the 12 kilometers belong to the first flight, the **Wrong question** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Wrong question",
      text: "The choice is true but answers another question: when instead of where, or the height instead of the number of steps.",
    },
    {
      name: "Vague for exact",
      text: "The choice says many, most or a great distance when the goal asks how many or how far. If the notes have the number, the sentence needs the number.",
    },
    {
      name: "Buried point",
      text: "The fact the goal asks you to emphasize sits in a side clause, such as one starting with which, while the main clause says something else.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Cover the notes",
    steps: [
      "Read the goal, then cover the notes with your hand or scrap paper.",
      "Read each choice and ask: would this sentence do the job for a reader who never saw the notes?",
      "Keep the one that does. Look at the notes only if two choices still seem to work.",
    ],
  },
  quiz: [
    {
      passage: `${NOTES}\n\n· The town of Brill held its first kite festival in 1988.\n\n· The festival lasts three days each April.\n\n· In 2010, visitors flew a record 900 kites at once.\n\n· Ticket sales pay for the town's music school.`,
      text: `The student wants to specify the year in which the kite festival began. ${ASK}`,
      choices: [
        "Brill's kite festival, which lasts three days, takes place each April.",
        "At Brill's kite festival in 2010, visitors flew a record 900 kites at once.",
        "The town of Brill has held a kite festival since 1988.",
        "Ticket sales from Brill's kite festival pay for the town's music school.",
      ],
      right: 2,
      why: "The question is when the festival began, and the first festival was in 1988. Has held a festival since 1988 says exactly that. The year 2010 is the year of the record, the **Wrong question** trap. April is a month, not the year the festival began. The music school does not answer a when question.",
      subject: "reading",
    },
    {
      passage: `${NOTES}\n\n· The town of Millbrook opened its first public library in 1921.\n\n· The library began with 300 donated books.\n\n· Today it holds more than 60,000 books.\n\n· It also lends tools, seeds and telescopes.`,
      text: "The student wants to emphasize how much the library's collection of books has grown. Before reading the choices, what should the student do first?",
      choices: [
        "Read all the notes and decide which fact is the most interesting.",
        "Turn the goal into a question: how many books then, and how many now?",
        "Look for the choice that uses the most facts from the notes.",
        "Check each choice against the notes to see whether its facts are accurate.",
      ],
      right: 1,
      why: "Start with the goal. How much the collection has grown asks for two numbers: 300 books then and more than 60,000 now. With that question in mind, a sentence about tools and telescopes is easy to cross out. Looking for the most interesting note or the most facts leaves the goal behind. Checking the facts comes last, since most of the choices are accurate.",
      subject: "reading",
    },
    {
      passage: `${NOTES}\n\n· The Lin River Bridge crosses the Lin River.\n\n· It is 400 meters long.\n\n· Workers finished it in just 9 months.\n\n· Similar bridges usually take about 2 years to build.`,
      text: "The student wants to emphasize how quickly the bridge was built. Maya chose this sentence: The Lin River Bridge, which was finished in just 9 months, is 400 meters long. Why is her choice not the best answer?",
      choices: [
        "It uses a fact that does not appear in the notes.",
        "It should also say that the bridge crosses the Lin River.",
        "It puts the fast building in a side clause, so its main point is the length.",
        "It never says how long the building took.",
      ],
      right: 2,
      why: "The goal says emphasize speed, so speed must be the main point. In Maya's sentence the 9 months sits in a which clause, and the main clause says the bridge is 400 meters long: the **Buried point** trap. A better sentence says workers finished the bridge in 9 months, far faster than the usual 2 years. Every fact she used is in the notes, and the 9 months do tell how long the building took. Naming the river would not help the goal.",
      subject: "reading",
    },
    {
      passage: `${NOTES}\n\n· The Vance Canal was built in three parts.\n\n· The north part opened in 1836.\n\n· The south part opened in 1829.\n\n· The middle part opened in 1841 and joined the other two.`,
      text: `The student wants to indicate the order in which the parts of the canal opened. ${ASK}`,
      choices: [
        "The south part of the Vance Canal opened first, followed by the north part and then the middle part.",
        "The north part of the Vance Canal opened first, followed by the south part and then the middle part.",
        "The middle part of the Vance Canal joined the north part to the south part in 1841.",
        "The three parts of the Vance Canal opened between 1829 and 1841.",
      ],
      right: 0,
      why: "Put the years in a row: 1829 south, 1836 north, 1841 middle. Only the choice that starts with the south part and ends with the middle part gives that order. North, south, middle is the order in the notes, not the order in time. The sentence about 1841 places only the middle part. Between 1829 and 1841 is true but does not say which part came first: the **Vague for exact** trap.",
      subject: "reading",
    },
    {
      passage: `${NOTES}\n\n· Sorrel Cave has more than 60 rooms.\n\n· The deepest room lies 410 meters below the ground.\n\n· The largest room is 85 meters long and lies 120 meters below the ground.\n\n· Tours of the cave go no deeper than 120 meters.`,
      text: `The student wants to specify how deep the largest room in the cave is. ${ASK}`,
      choices: [
        "The deepest room in Sorrel Cave lies 410 meters below the ground.",
        "The largest room in Sorrel Cave is 85 meters long, a size no other room can match.",
        "Tours of Sorrel Cave, which has more than 60 rooms, go no deeper than 120 meters.",
        "The largest room in Sorrel Cave lies 120 meters below the ground.",
      ],
      right: 3,
      why: "The goal asks for the depth of the largest room: 120 meters below the ground. The 410 meters belong to the deepest room, and the 85 meters are a length, not a depth: both are the **Wrong question** trap. The sentence about tours has the right number but says how deep the tours go and never mentions the largest room.",
      subject: "reading",
    },
  ],
};

export default lesson;
