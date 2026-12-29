import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "rw-main-idea",
  spot: "The question asks which choice best states the main idea of the text. The text can be about science or history, or it can come from a story or poem.",
  rules: [
    "Main idea: what every sentence supports",
    "Look after: but, however, yet, though",
    "Covers the whole text, nothing more",
  ],
  figure: {
    kind: "passage",
    text: "For years, city planners treated street trees as decoration. But a summer study found that blocks with full tree cover were up to 5 degrees cooler than bare blocks nearby. Some cities now plant trees to protect people from heat waves.",
    marks: [
      { find: "treated street trees as decoration", tone: "red", note: "the old view" },
      {
        find: "blocks with full tree cover were up to 5 degrees cooler",
        tone: "green",
        note: "the main idea",
      },
      {
        find: "plant trees to protect people from heat waves",
        tone: "blue",
        note: "a detail",
      },
    ],
  },
  strategy: {
    name: "Say the point first",
    steps: [
      "Read the whole text.",
      "Find the sentence the others support. Check the last sentence and anything after but, however or yet.",
      "Say the main idea in your own words, in about ten words.",
      "Pick the choice that covers the whole text, then check every word of it.",
    ],
  },
  tries: [
    {
      text: "Which choice best states the main idea of the text?",
      passage:
        "Many people think of bats as dirty pests. In fact, many bats help farmers: a single bat can eat hundreds of insects in an hour, including beetles and moths that damage crops. Some farmers now put up bat houses to invite bats onto their land.",
      choices: [
        "Bats are dirty pests that farmers should keep away.",
        "Bats, often seen as pests, help farmers by eating insects that damage crops.",
        "Some farmers put up bat houses on their land.",
        "Many animals help people in surprising ways.",
      ],
      right: 1,
      why: "The text starts with the old view of bats, then turns to its real point: bats help farmers by eating crop-damaging insects. The first choice is the view the text argues against, **The old view** trap, and bat houses are only one detail, the **Too narrow** trap.",
      twin: {
        text: "Which choice best states the main idea of the text?",
        passage:
          "Spiders are often seen as something to sweep away. Yet the spiders in a typical house catch flies, mosquitoes and other pests that can spread germs. Some scientists suggest leaving the harmless ones alone.",
        choices: [
          "Some scientists suggest leaving spiders alone.",
          "Insects of many kinds live inside homes.",
          "Spiders are pests that should be swept out of homes.",
          "House spiders, often swept away, help by catching pests that can spread germs.",
        ],
        right: 3,
        why: "The text opens with the usual view, then turns: house spiders catch pests that spread germs. Sweeping spiders out is the view the text pushes back on, **The old view** trap, and the scientists' advice is one detail, the **Too narrow** trap.",
      },
    },
    {
      text: "Which choice best states the main idea of the text?",
      passage:
        "Leo had never ridden a bike without training wheels. On his first try, he wobbled and fell twice. Then his older sister ran beside him, one hand on the back of his seat, and told him to look ahead instead of down. By the end of the street, he was riding on his own, and she had already let go.",
      choices: [
        "Leo fell off his bike twice on his first try.",
        "Learning to ride a bike is hard for most children.",
        "With his sister's help and advice, Leo learns to ride on his own.",
        "Leo's sister is a faster rider than Leo is.",
      ],
      right: 2,
      why: "The story moves from Leo falling to Leo riding alone, and his sister's help is what changes things. The falls are one detail, the **Too narrow** trap, and most children goes beyond this one story, the **Too broad** trap.",
      twin: {
        text: "Which choice best states the main idea of the text?",
        passage:
          "Priya dreaded giving her speech in front of the class. Her voice cracked on the first line, and she lost her place. Then she spotted her best friend in the back row giving a thumbs-up, took a breath, and finished the speech clearly.",
        choices: [
          "A friend's quiet encouragement helps Priya get through her speech.",
          "Priya's voice cracked on the first line of her speech.",
          "Most students are afraid of speaking in front of a class.",
          "Priya's best friend is a better speaker than Priya is.",
        ],
        right: 0,
        why: "The story turns when Priya sees her friend's thumbs-up and finishes clearly, so the point is the friend's encouragement. The cracked voice is one detail, the **Too narrow** trap, and most students goes beyond the story, the **Too broad** trap.",
      },
    },
    {
      text: "Which choice best states the main idea of the text?",
      passage:
        "Each autumn, the people of a small island village gather seaweed from the shore and spread it over their fields. Through the winter, the seaweed breaks down and feeds the soil. Farmers there say that potatoes have grown well this way for as long as anyone can remember.",
      choices: [
        "Seaweed breaks down over the winter.",
        "The people of a village have long used seaweed to feed the soil of their fields.",
        "Seaweed is the best food for soil anywhere in the world.",
        "Potatoes are the only crop that the village can grow.",
      ],
      right: 1,
      why: "No sentence turns against another here. Every sentence helps to show one thing: the villagers feed their soil with seaweed, and have done so for a long time. The winter is one detail, the **Too narrow** trap. Anywhere in the world goes past this village, the **Too broad** trap. The text never says that nothing but potatoes can grow there.",
      twin: {
        text: "Which choice best states the main idea of the text?",
        passage:
          "Researchers placed small microphones in a field of tomato plants. When some of the plants went without water for several days, the microphones picked up short clicks, too high for people to hear. Plants that had been watered made almost no sound.",
        choices: [
          "Microphones can pick up sounds too high for people to hear.",
          "All plants use sound to ask for water.",
          "Tomato plants die when they go several days without water.",
          "Tomato plants that lack water make high clicks that watered plants rarely make.",
        ],
        right: 3,
        why: "No sentence turns against another here. The study compares dry plants with watered plants, and the clicks are what the researchers found. The microphones are one detail, the **Too narrow** trap. All plants goes past the tomato plants in the study, the **Too broad** trap. The text never says that the plants died.",
      },
    },
  ],
  traps: [
    {
      name: "Too narrow",
      text: "One true detail dressed up as the whole point. It is in the text, but the other sentences do not support it.",
    },
    {
      name: "Too broad",
      text: "A big claim about all people, all animals or all places that the text never makes. Check every word of the choice.",
    },
    {
      name: "The old view",
      text: "The idea the text sets up only to push back on. If a choice matches the sentence before however, it is usually this trap.",
    },
  ],
  quiz: [
    {
      passage:
        "Theo had always thought his small town was boring. On his last evening before leaving for college, he walked past the bakery, the creek and the old ball field, and at each one a memory stopped him. By the time he reached home, he was surprised to find he did not want to go.",
      text: "Which choice best states the main idea of the text?",
      choices: [
        "Theo plans to study history in college.",
        "Theo walks past a bakery, a creek and a ball field.",
        "Small towns are better places to live than big cities.",
        "Before leaving, Theo realizes he loves the town he thought was boring.",
      ],
      right: 3,
      why: "Say the point first: Theo starts out bored with his town and ends up not wanting to leave. Only the choice about realizing he loves the town covers that change. The walk past the bakery, creek and ball field is too narrow, one detail. Small towns being better than cities is too broad. Studying history is never mentioned.",
      subject: "reading",
    },
    {
      passage:
        "Most people think of bats as pests. However, many bats eat thousands of insects each night, and farmers who protect bat roosts often need less bug spray on their crops.",
      text: "A student wants to find the main idea of this text. What should the student do first?",
      choices: [
        "Read the first sentence and pick the choice that matches it.",
        "Read the whole text and find the idea that comes after However.",
        "Find the most surprising number and build the answer around it.",
        "Pick the choice that repeats the most words from the text.",
      ],
      right: 1,
      why: "The first move is to read the whole text and find the sentence the others support, which here comes after the turn word However: bats help farmers. Matching only the first sentence picks the old view, that bats are pests. Building on the number of insects is too narrow, one detail. Repeating the most words from the text finds a choice that sounds close, not one that covers the whole point.",
      subject: "reading",
    },
    {
      passage:
        "Glass was once thought too fragile for tall buildings. Engineers have since learned to layer and heat-treat it, and today some towers use glass panels for whole walls and even for floors that visitors can walk on.",
      text: "A student says the main idea is that some towers have glass floors visitors can walk on. Why is that answer wrong?",
      choices: [
        "It is one detail, not the point the whole text makes.",
        "It is the old view that the text pushes back on.",
        "It is not stated anywhere in the text.",
        "It makes a bigger claim than the text supports.",
      ],
      right: 0,
      why: "The student fell for the too narrow trap. Glass floors are one example that supports the main idea: glass, once thought too fragile, is now strong enough for tall buildings. It is not the old view, which is that glass is too fragile. It is stated in the text. It is a smaller claim than the main idea, not a bigger one.",
      subject: "reading",
    },
    {
      passage:
        "Honey almost never spoils. Its low water content and natural acids keep bacteria from growing, which is why honey sealed in jars for centuries can still be safe to eat.",
      text: "Four questions could be asked about this text. Which one asks you to find the main idea, the point the text makes?",
      choices: [
        "According to the text, what keeps bacteria from growing in honey?",
        "Which choice best describes the function of the second sentence?",
        "Which choice best states the main purpose of the text?",
        "Which choice best states the central point the text makes about honey?",
      ],
      right: 3,
      why: "The central point the text makes is another way of asking for the main idea, so this strategy fits it. The main purpose question looks alike but asks why the writer wrote the text, such as to explain or to argue. The question about what keeps bacteria away asks for a key detail. The function of a sentence asks what one sentence does.",
      subject: "reading",
    },
    {
      passage:
        "Ancient Roman concrete has lasted for 2,000 years, while much modern concrete cracks within decades. Researchers long assumed the Romans simply used better ingredients. Recent tests suggest something else: small white lumps of lime, once seen as signs of careless mixing, may let the concrete fill its own cracks when water seeps in.",
      text: "Which choice best states the main idea of the text?",
      choices: [
        "Roman builders mixed their concrete carelessly, leaving lumps of lime.",
        "Modern concrete often cracks within a few decades.",
        "Lumps of lime once seen as mistakes may explain why Roman concrete lasts so long.",
        "Ancient builders were more skilled than modern engineers.",
      ],
      right: 2,
      why: "The turn comes at something else: the lime lumps, not better ingredients, may let the concrete repair itself. Only the choice about the lumps explaining why it lasts covers the whole text. Careless mixing is the old view the text pushes back on. Modern concrete cracking is too narrow, one detail. More skilled builders is too broad and never claimed.",
      subject: "reading",
    },
  ],
};

export default lesson;
