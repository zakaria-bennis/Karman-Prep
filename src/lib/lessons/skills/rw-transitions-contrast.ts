import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "rw-transitions-contrast",
  spot: "A blank at the start or in the middle of a sentence, and the question asks for the most logical transition.",
  rules: [
    "Same way: moreover, similarly, in addition",
    "Turn: however, though, by contrast, nevertheless, still. Fixing a wrong idea: actually, rather, on the contrary",
    "Result: therefore, as a result, thus",
  ],
  figure: {
    kind: "road",
    turn: "contrast",
    before: "Most frogs lay their eggs in water.",
    after: "the gliding frog lays its eggs on leaves above a pond.",
    word: "However,",
  },
  strategy: {
    name: "Predict the turn",
    steps: [
      "Cover the choices.",
      "Read the sentence before the blank and the sentence with it.",
      "Say how they connect in one word: and, but, or so.",
      "Pick the choice that matches, and cross off any that point the other way.",
    ],
  },
  tries: [
    {
      text: "Which choice completes the text with the most logical transition?",
      passage:
        "Most birds build nests out of twigs and grass. ______ the emperor penguin builds no nest at all and holds its egg on its feet.",
      choices: ["Likewise,", "For instance,", "By contrast,", "Therefore,"],
      right: 2,
      why: "The second sentence shows a bird that does the opposite of most birds, so it calls for a contrast: By contrast. Likewise would say the penguin builds a nest too, **The wrong turn** trap.",
      twin: {
        text: "Which choice completes the text with the most logical transition?",
        passage:
          "Most cats avoid water whenever they can. ______ the Turkish Van cat often swims in lakes and streams.",
        choices: ["However,", "Similarly,", "As a result,", "In other words,"],
        right: 0,
        why: "Most cats avoid water, but this cat swims, so the second sentence turns the other way: However. Similarly would say the Turkish Van avoids water too, **The wrong turn** trap.",
      },
    },
    {
      text: "Which choice completes the text with the most logical transition?",
      passage:
        "The new playground took a full year longer to build than the town had planned. ______ children filled it from the very first day it opened.",
      choices: ["As a result,", "Nevertheless,", "Similarly,", "For example,"],
      right: 1,
      why: "A late playground might be expected to disappoint, yet children filled it at once. Nevertheless grants the delay and pushes past it. As a result would make the delay the reason the children came, **The wrong turn** trap.",
      twin: {
        text: "Which choice completes the text with the most logical transition?",
        passage:
          "The movie got poor reviews from most critics. ______ it sold more tickets than any other film that summer.",
        choices: ["Therefore,", "In other words,", "Likewise,", "Even so,"],
        right: 3,
        why: "Poor reviews would lead you to expect few tickets, but the movie sold the most. Even so grants the first point and pushes past it. Therefore would make the poor reviews the reason for the big sales, **The wrong turn** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Half the story",
      text: "The blank links two sentences. If you read only the sentence with the blank, you cannot tell whether the idea turns.",
    },
    {
      name: "The wrong turn",
      text: "The choice points the wrong way, such as Likewise when the text turns. If two choices both turn, check the kind of turn: By contrast sets two facts side by side, and Nevertheless keeps going despite a problem.",
    },
    {
      name: "Look-alike choices",
      text: "When two choices mean the same thing, such as Therefore and Thus, they cannot both be the one right answer, so both are almost always wrong.",
    },
  ],
  quiz: [
    {
      passage:
        "A honeybee can sting a person only once, because its barbed stinger tears away from its body. ______ a bumblebee can sting a person many times without harming itself.",
      text: "Which choice completes the text with the most logical transition?",
      choices: ["For example,", "In contrast,", "Therefore,", "Additionally,"],
      right: 1,
      why: "A honeybee stings a person once; a bumblebee can do it many times. Two different animals are compared as opposites, so In contrast fits. Therefore claims one fact causes the other, and Additionally and For example go the same way.",
      subject: "reading",
    },
    {
      passage:
        "Most of the houses on Linden Road look different from the way they did a century ago. ______ the old Barlow house, once a plain white cottage, now has blue walls and a glass tower.",
      text: "Which choice completes the text with the most logical transition?",
      choices: ["However,", "Therefore,", "For example,", "By contrast,"],
      right: 2,
      why: "Most houses on the road have changed, and the Barlow house is one house that changed. The second sentence is one case of the first, so For example fits. The change from a white cottage to blue walls happens inside the second sentence, not between the two sentences. However and By contrast are the **Half the story** trap: a student who reads only the second sentence sees a change and picks a turn. Therefore would make the changes to the other houses the reason this house changed, and the passage gives no such reason.",
      subject: "reading",
    },
    {
      passage:
        "For centuries, the river flooded the valley every spring and left a layer of fresh mud behind. ______ the valley's soil became some of the richest farmland in the region.",
      text: "Which choice completes the text with the most logical transition?",
      choices: ["However,", "Nevertheless,", "By contrast,", "As a result,"],
      right: 3,
      why: "The floods left fresh mud, and the mud made the soil rich: a cause and its result, not a turn. This one checks that you predict before you pick. The other three choices all turn against the first sentence.",
      subject: "reading",
    },
    {
      passage:
        "Sharks have survived in Earth's oceans for more than 400 million years, outlasting the dinosaurs. ______ many shark species are now among the most threatened animals in the sea.",
      text: "Which choice completes the text with the most logical transition?",
      choices: ["Instead,", "Even so,", "In other words,", "Accordingly,"],
      right: 1,
      why: "The first sentence grants that sharks are great survivors; the second says they are threatened anyway. That grant-then-push turn is Even so. Instead turns too, but instead means one thing took the place of another, and the danger today does not replace the long past. Accordingly would make the long survival the reason for the threat.",
      subject: "reading",
    },
    {
      passage:
        "Because octopuses have soft bodies and no shell, many people assume they have few ways to protect themselves. ______ an octopus can change color in under a second, squirt a cloud of ink, and squeeze through a gap the size of a coin.",
      text: "Which choice completes the text with the most logical transition?",
      choices: ["However,", "Similarly,", "For this reason,", "Second,"],
      right: 0,
      why: "The first sentence states a belief, and the second shows the belief is wrong: the idea turns, so However fits. For this reason would make the belief the cause of the octopus's defenses, and Similarly and Second go the same way.",
      subject: "reading",
    },
  ],
};

export default lesson;
