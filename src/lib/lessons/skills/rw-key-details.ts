import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "rw-key-details",
  spot: "The question starts with According to the text or Based on the text, or asks what the text most strongly suggests about someone or something.",
  rules: [
    "States: point to the line",
    "Suggests: one small step from the line",
    "Same meaning, new words",
    "Check the who and the what",
  ],
  figure: {
    kind: "passage",
    text: "When a small museum added free evening hours on Thursdays, visits by families rose by half. Weekend visits stayed about the same, and the gift shop sold more postcards than ever.",
    marks: [
      { find: "visits by families rose by half", tone: "green", note: "answers the question" },
      { find: "Weekend visits stayed about the same", tone: "blue", note: "a different group" },
    ],
  },
  strategy: {
    name: "Find, then match",
    steps: [
      "Note exactly what the question asks about: a person, a cause, a result or a time.",
      "Find the sentence in the text about that thing.",
      "Say that sentence in your own words. If the question says suggests, ask what must follow from the sentence.",
      "Pick the choice that means the same. Check its subject and verb against the text.",
    ],
  },
  tries: [
    {
      text: "According to the text, why do honeybees beat their wings at the hive's entrance?",
      passage:
        "Honeybees sometimes gather at the hive's entrance on hot days and beat their wings together. The moving air flows into the hive and keeps the wax combs inside from getting too warm and melting.",
      choices: [
        "To warn other bees of danger",
        "To dry the honey stored in the combs",
        "To keep the wax combs from melting",
        "To gather at the entrance on hot days",
      ],
      right: 2,
      why: "The text says the moving air keeps the wax combs from getting too warm and melting. Drying honey may be true of bees, but this text never says it, the **Outside fact** trap, and gathering at the entrance is what they do, not why.",
      twin: {
        text: "According to the text, what protects the frogs' cells while they are frozen?",
        passage:
          "In winter, some frogs let parts of their bodies freeze solid. A sugar in their blood protects their cells from damage, so when spring comes, the frogs thaw out and hop away.",
        choices: [
          "A sugar in their blood",
          "The warm mud at the bottom of ponds",
          "Thawing out in the spring",
          "A thick layer of fat under the skin",
        ],
        right: 0,
        why: "The text says a sugar in the frogs' blood protects their cells. Warm mud and fat are never mentioned, the **Outside fact** trap, and thawing in spring is what happens later, not what protects them.",
      },
    },
    {
      text: "According to the text, what happened to the one-room schoolhouse after the factory opened?",
      passage:
        "In 1920, a large factory opened in the farming town of Elm Grove. Over the next decade, many young people left their family farms to take factory jobs. The town's one-room schoolhouse, which had taught farm children for fifty years, was replaced by a brick school with eight classrooms.",
      choices: [
        "It was turned into a factory.",
        "It taught farm children for fifty more years.",
        "It moved to a nearby farm.",
        "It was replaced by a larger brick school.",
      ],
      right: 3,
      why: "The text says the schoolhouse was replaced by a brick school with eight classrooms. Fifty years is how long it had already taught, moved into the wrong place, the **Mash-up** trap.",
      twin: {
        text: "According to the text, what happened to Clearwater's main street after the highway opened?",
        passage:
          "When a new highway opened north of Clearwater in 1965, trucks stopped using the town's main street. Within a few years, the gas station and diner on that street had closed, and the town turned the old main street into a park.",
        choices: [
          "It was widened to carry more trucks.",
          "It was turned into a park.",
          "It got a new gas station and diner.",
          "It became part of the new highway.",
        ],
        right: 1,
        why: "The text says the town turned the old main street into a park. The gas station and diner closed rather than opened, so that choice mixes up the details, the **Mash-up** trap.",
      },
    },
    {
      text: "What does the text most strongly suggest about the clockmaker?",
      passage:
        "Nils Aune repaired clocks in the town of Verdal for forty years. He kept a notebook in which he wrote down every clock that he repaired, with the name of its owner and the price of the work. The notebook lists more than 6,000 clocks. Beside about 900 of them, in place of a price, Aune wrote only the words “next time.” No later page shows that any of those owners ever paid.",
      choices: [
        "He raised his prices several times in forty years.",
        "He was better known than any other clockmaker in the region.",
        "He repaired some clocks without ever being paid for the work.",
        "He often forgot which clocks he had already repaired.",
      ],
      right: 2,
      why: "No line says that Aune worked for free, but two lines together make that follow: next time stands where a price should be, and no later page shows a payment. The text gives no prices to compare and names no other clockmaker, the **Outside fact** trap. Aune wrote down every repair, so nothing suggests that he forgot any.",
      twin: {
        text: "What does the text most strongly suggest about the seabird?",
        passage:
          "Each spring, one kind of petrel digs its burrows on a small island and lays a single egg there. For years, scientists checked the island during the day and saw only a few of the birds. Then they set up a camera that films in the dark. In one night, the camera counted more than 2,000 petrels landing on the island. By sunrise, all but a handful had gone into their burrows or back out to sea.",
        choices: [
          "The bird lays more eggs in some years than in others.",
          "The bird is most active on the island at night.",
          "The bird has begun to leave the island for a larger one.",
          "The bird can see better in the dark than other seabirds can.",
        ],
        right: 1,
        why: "No line says when the bird is most active, but two lines together make the answer follow: more than 2,000 birds landed in one night, and at sunrise almost all of them were out of sight. The text gives one egg each spring, never mentions a larger island, and compares the petrel with no other seabird, so the other choices fall into the **Outside fact** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Word match",
      text: "The choice copies the text's words but changes who did what. Tripled is in the text, but it describes the town, not the ferry.",
    },
    {
      name: "Mash-up",
      text: "The choice joins two true details into a claim the text never makes. Each piece sounds familiar, so it feels right.",
    },
    {
      name: "Outside fact",
      text: "The choice may be true in real life, but no line of the text says so or makes it follow. If you cannot point to the line, cross the choice off.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Point to the line",
    steps: [
      "Before you read the choices, put your finger on the sentence that answers the question.",
      "Check who does what in that sentence.",
      "Cross off any choice that changes the who or the what, even if it uses the text's words.",
    ],
  },
  quiz: [
    {
      passage:
        "After the city painted bike lanes on Elm Avenue, the number of people cycling on the street doubled in a year. Car traffic on Elm Avenue dropped slightly, while traffic on nearby Oak Street stayed the same.",
      text: "According to the text, what happened to car traffic on Elm Avenue after the bike lanes were painted?",
      choices: [
        "It doubled in a year.",
        "It went down a little.",
        "It moved over to Oak Street.",
        "It caused more accidents.",
      ],
      right: 1,
      why: "Find the line about car traffic on Elm Avenue: it dropped slightly. Went down a little says the same thing in new words. Doubled is a word match: it describes the number of cyclists, not cars. Moving to Oak Street is a mash-up of two separate facts; Oak Street traffic stayed the same. Accidents are an outside fact, never mentioned.",
      subject: "reading",
    },
    {
      passage:
        "The ruby-throated hummingbird weighs about as much as a penny. Each fall, many fly nonstop across the Gulf of Mexico, a trip of about 500 miles, after eating enough to nearly double their weight.",
      text: "A question asks: According to the text, what do many of these hummingbirds do before crossing the Gulf of Mexico? What should a student do first?",
      choices: [
        "Note that the question asks about what happens before the trip, then find that part of the text.",
        "Pick the choice that uses the most words from the text.",
        "Think about what birds usually do before long flights.",
        "Combine the facts about the bird's weight and the trip's length into one answer.",
      ],
      right: 0,
      why: "The first move is to note exactly what the question asks about, here what happens before the trip, and then find that line: they eat enough to nearly double their weight. Picking the choice with the most text words leads to the word match trap. Thinking about birds in general invites an outside fact. Combining weight and distance builds a mash-up.",
      subject: "reading",
    },
    {
      passage:
        "A mine opened beside the village of Kell in 1902. A map drawn in 1911 shows a school, a church, a store and forty houses in the village. The mine closed in 1915. A second map, drawn in 1931 at the same scale, shows the church and four houses.",
      text: "What does the text most strongly suggest about Kell?",
      choices: [
        "Its church was built before the mine opened.",
        "Its houses were too old to be repaired.",
        "Most of its people had left by 1931.",
        "Its mine opened again after 1931.",
      ],
      right: 2,
      why: "No line says that people left, but two lines together make that follow: forty houses in 1911, and only four in 1931. The church is on both maps, but the text never says when the church was built. The age of the houses and a new start for the mine are never mentioned either. All three are the **Outside fact** trap.",
      subject: "reading",
    },
    {
      passage:
        "For most of the year, the village of Ostby has 300 people. In the last week of June, the village bakery orders ten times its usual amount of flour, the school gym is filled with beds, and farmers rent out their fields for tents. By the second week of July, the beds are back in storage.",
      text: "A question asks: What does the text most strongly suggest about Ostby? A student chose the answer that many visitors come to the village for a short time around the end of June. Is the student right?",
      choices: [
        "No, because the text never uses the word visitors.",
        "Yes, because the text says how many visitors come to Ostby each summer.",
        "No, because the beds in the gym are for the village's own students.",
        "Yes, because the extra flour, the beds and the tents all point to many visitors.",
      ],
      right: 3,
      why: "The question says suggests, so no line has to say the answer. Ten times the flour, a gym full of beds and fields of tents only make sense if many more people than 300 are in Ostby, and the beds are put away again in July. The text gives no number of visitors. That the word visitors is missing does not matter, since the lines make the answer follow. Beds for the village's own students would be an **Outside fact**.",
      subject: "reading",
    },
    {
      passage:
        "The bristlecone pines of the western mountains grow extremely slowly. In the cold, dry air, a tree may add less than a millimeter of width in a year. Parts of an old tree's trunk can die back, while a single strip of living bark keeps the rest of the tree alive.",
      text: "According to the text, how can a bristlecone pine survive when parts of its trunk die?",
      choices: [
        "A thin band of living bark can support the whole tree.",
        "It adds more than a millimeter of width each year.",
        "The cold, dry air keeps the dead wood from rotting.",
        "It grows a new trunk beside the old one.",
      ],
      right: 0,
      why: "Find the line about parts of the trunk dying: a single strip of living bark keeps the rest of the tree alive. A thin band of living bark supporting the whole tree means the same in new words. More than a millimeter is a word match that flips less than into more than. Dry air stopping rot is an outside fact. A new trunk is never mentioned.",
      subject: "reading",
    },
  ],
};

export default lesson;
