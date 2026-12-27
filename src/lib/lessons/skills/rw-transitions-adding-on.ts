import type { Lesson } from "../types";

const ASK = "Which choice completes the text with the most logical transition?";

const lesson: Lesson = {
  id: "rw-transitions-adding-on",
  spot: "A blank at the start of a sentence, a question about the most logical transition, and several choices that go on the same way, such as For example, Indeed, Then and There.",
  rules: [
    "One case: for example. New point: moreover",
    "Order in time: then, meanwhile, finally",
    "Where and how often: there, sometimes",
    "Same point again: indeed, in other words",
  ],
  figure: {
    kind: "road",
    turn: "add",
    before: "Sea otters use rocks to crack open clams.",
    after: "they wrap themselves in kelp so they do not drift away while they sleep.",
    word: "In addition,",
  },
  strategy: {
    name: "Class first, then kind",
    steps: [
      "Read both sentences and say each one in a few plain words.",
      "Nothing turns? Cross out every contrast word. Nothing is caused? Cross out every result word.",
      "Ask what the second sentence gives: one case, the next event, a place, how often, proof, a new point or the same idea again.",
      "Pick the word for that kind, and cross out pairs that mean the same thing.",
    ],
  },
  tries: [
    {
      text: ASK,
      passage:
        "Some animals can survive without drinking water for a long time. ______ the kangaroo rat of the American desert can live its whole life without drinking, getting water from the seeds it eats.",
      choices: ["In other words,", "However,", "Similarly,", "For example,"],
      right: 3,
      why: "The second sentence names one animal that shows the first sentence's point, so it is an example: For example. In other words would restate the idea instead of giving a case of it, the **Example or restatement** trap.",
      twin: {
        text: ASK,
        passage:
          "Some buildings are designed to save energy. ______ one office tower in Seattle collects rainwater for its toilets and gets power from solar panels on its roof.",
        choices: ["For instance,", "In other words,", "Nevertheless,", "Likewise,"],
        right: 0,
        why: "The second sentence describes one building that shows the first sentence's point, so it is an example: For instance. In other words would restate the idea, the **Example or restatement** trap.",
      },
    },
    {
      text: ASK,
      passage:
        "The first seeds that the volunteers planted in the old quarry died, and so did the second. ______ after nine years of trying, a thin green meadow covered the stone.",
      choices: ["Previously,", "Eventually,", "For instance,", "Similarly,"],
      right: 1,
      why: "Put the events in order: two plantings fail, nine years pass, and then a meadow grows. The meadow comes last, so Eventually fits. Previously would put the meadow before the first seeds, the **Timeline flip** trap. A meadow that lives is not a case of seeds that died, and it is not like them either.",
      twin: {
        text: ASK,
        passage:
          "The chef simmers the bones for six hours, until the broth turns a deep gold. ______ she strains the broth through a cloth and throws the bones away.",
        choices: ["Then,", "Earlier,", "In other words,", "For example,"],
        right: 0,
        why: "Put the steps in order: the bones simmer for six hours, and after that the chef strains the broth. Then fits. Earlier would put the straining before the broth is made, the **Timeline flip** trap. Straining is a new step, not the simmering said again and not one case of simmering.",
      },
    },
    {
      text: ASK,
      passage:
        "In 1931, the painter Lucia Moretti moved to a fishing village on the coast of Maine. ______ she painted the gray boats and bright houses that made her famous.",
      choices: ["Elsewhere,", "In other words,", "There,", "Similarly,"],
      right: 2,
      why: "The first sentence names a place, a fishing village. The boats and houses in her paintings are the ones in that village, so There fits. Elsewhere would send her to another place to paint. The paintings are not the move said again, and painting boats is not like moving to a village.",
      twin: {
        text: ASK,
        passage:
          "The top of Kessler Hill is the darkest spot in the county, far from any streetlight. ______ volunteers built a small observatory, where visitors can look at the rings of Saturn.",
        choices: ["Likewise,", "There,", "Elsewhere,", "In other words,"],
        right: 1,
        why: "The first sentence names a place, the top of Kessler Hill. A dark spot is where an observatory belongs, so There fits. Elsewhere would put the observatory in another place, and then the dark hilltop would have nothing to do with it. An observatory is not a dark hilltop said again, and not a second dark spot like the first.",
      },
    },
  ],
  traps: [
    {
      name: "Example or restatement",
      text: "For example needs one specific case of the idea. In other words needs the same idea said again. Ask: is the second sentence one case, or the whole idea in new words?",
    },
    {
      name: "New point or proof",
      text: "Moreover and in addition need a new point. When the second sentence only backs up the point already made, use indeed or in fact.",
    },
    {
      name: "Timeline flip",
      text: "A time word that points the wrong way, such as previously for something that happened later. Watch the verbs and dates: had been means earlier.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Test with plain words",
    steps: [
      "Say a plain word between the two sentences: also, like that, for example, that is, after that, or in that place.",
      "Also means a new point. Like that means a similar case. For example means one case.",
      "That is means the same idea again. After that means a later event.",
      "Pick the choice that means the plain word that fit.",
    ],
  },
  quiz: [
    {
      passage:
        "The new library downtown has a rooftop garden where visitors can sit and read outdoors on warm days. ______ it offers free evening classes in coding and photography for adults.",
      text: "Jon filled the blank with Indeed. Why is his choice wrong?",
      choices: [
        "The classes are a new point about the library, not proof of the garden, so In addition fits.",
        "The classes are a case of the garden, so For example fits.",
        "The classes say the same thing as the garden, so In other words fits.",
        "The classes go against the garden, so However fits.",
      ],
      right: 0,
      why: "Both sentences list good things about one library, so the second adds a point, and In addition fits. Jon fell for the **New point or proof** trap: indeed backs up a point already made, and evening classes do not prove anything about a rooftop garden. The classes are not one case of the garden, so For example fails. They are a different idea, not the same one restated. Nothing in the sentences turns, so However fails.",
      subject: "reading",
    },
    {
      passage:
        "Many desert animals are active only at night, when the air is cooler. ______ the fennec fox sleeps in a burrow during the day and hunts after dark.",
      text: ASK,
      choices: ["In other words,", "Likewise,", "For example,", "Moreover,"],
      right: 2,
      why: "The first sentence makes a claim about many desert animals, and the fennec fox is one of them, so the link is an example: For example fits. The tempting In other words would mean the second sentence repeats the whole idea, but it names just one animal: the **Example or restatement** trap. Likewise would set the fox beside the desert animals, as if the fox were not one of them. Moreover would add a new point instead of showing one case.",
      subject: "reading",
    },
    {
      passage:
        "In parts of Africa, a bird called the greater honeyguide leads people to wild beehives. ______ the bird calls loudly and flies from tree to tree, waiting for the people to catch up.",
      text: ASK,
      choices: ["Elsewhere,", "Typically,", "In contrast,", "Afterward,"],
      right: 1,
      why: "The second sentence tells what the bird does on most trips, so a word for how often fits: Typically. Elsewhere would move the bird to another place, but the bird is still leading people to beehives. Calling and waiting are how the bird leads, so nothing turns, and In contrast fails. Afterward would put the calling after the trip to the hive, when the people no longer need a guide.",
      subject: "reading",
    },
    {
      passage:
        "Before 1869, traveling from the East Coast of the United States to California took months by wagon or by ship. In 1869, workers finished the first railroad line across the country. ______ the same trip could be made in about a week.",
      text: ASK,
      choices: ["Previously,", "Meanwhile,", "Nevertheless,", "Subsequently,"],
      right: 3,
      why: "Put the events in order: months of travel before 1869, the railroad in 1869, then a trip of about a week. The fast trip comes after the railroad, so Subsequently fits. The tempting Previously is the **Timeline flip** trap: the passage opens with the past, but the blank points to the time after the railroad. Meanwhile would make the week-long trip happen while the line was still being built. Nevertheless would signal a surprise.",
      subject: "reading",
    },
    {
      passage:
        "The new bridge at Corrow is far stronger than the small valley needs. ______ when engineers parked forty loaded trucks on the bridge at once, the deck bent by less than an inch.",
      text: ASK,
      choices: ["Indeed,", "Similarly,", "In addition,", "Instead,"],
      right: 0,
      why: "The first sentence claims that the bridge is very strong. The forty trucks prove the claim, so a word that backs up the same point fits: Indeed. The tempting In addition is the **New point or proof** trap: the test with the trucks is about the same strength, not a new point. Similarly would need a second case that is like the first, such as another strong bridge. Instead would mean the test took the place of something.",
      subject: "reading",
    },
  ],
};

export default lesson;
