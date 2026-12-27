import type { Lesson } from "../types";

const ASK = "Which choice completes the text with the most logical transition?";

const lesson: Lesson = {
  id: "rw-transitions-cause-and-sequence",
  spot: "A blank at the start of a sentence, a question about the most logical transition, and choices such as Therefore, As a result, Accordingly and To that end.",
  rules: [
    "Result: therefore, thus, as a result, accordingly",
    "Purpose: to that end, to this end",
    "Method: in doing so, in this way",
    "Two events in a row are not yet cause and effect",
  ],
  figure: {
    kind: "road",
    turn: "cause",
    before: "Heavy rain soaked the hillside for three days.",
    after: "the soil loosened and slid onto the road below.",
    word: "As a result,",
  },
  strategy: {
    name: "Test with because",
    steps: [
      "Read both sentences and say each one in a few plain words.",
      "Put because in front of the first sentence. If the two make no sense together, cross out every cause and effect word.",
      "If they make sense, ask what the first sentence gives: a cause, a goal or an action.",
      "A cause takes a result word. A goal takes to that end. An action takes in doing so.",
    ],
  },
  tries: [
    {
      text: ASK,
      passage:
        "Heavy rain fell on the valley for three days straight. ______ the river rose over its banks and flooded the park.",
      choices: ["Previously,", "Consequently,", "For instance,", "Even so,"],
      right: 1,
      why: "Put because in front: because heavy rain fell for three days, the river flooded the park. The rain is the cause and the flood is the result, so Consequently fits. Previously would place the flood before the rain. A flood is not one case of rain, so For instance fails. Even so would make the flood a surprise after so much rain.",
      twin: {
        text: ASK,
        passage:
          "The school's heating system broke on Monday morning. ______ classes moved to the warm gym until it was fixed.",
        choices: ["As a result,", "Before that,", "In contrast,", "For example,"],
        right: 0,
        why: "Put because in front: because the heating system broke, classes moved to the warm gym. The move is the result, so As a result fits. Before that would put the move ahead of the breakdown. Nothing turns, so In contrast fails, and the move is not one case of a broken heating system.",
      },
    },
    {
      text: ASK,
      passage:
        "The library's oldest maps fade when they are left in bright light. ______ the maps hang in a dim room with no windows.",
      choices: ["In other words,", "Nevertheless,", "Likewise,", "Accordingly,"],
      right: 3,
      why: "Put because in front: because the maps fade in bright light, the maps hang in a dim room. The first sentence is the reason, so a result word fits, and accordingly means for that reason. Nevertheless would make the dim room a surprise, but a dim room is just what the maps need. The room is not the fading said again, and not a second case like the first.",
      twin: {
        text: ASK,
        passage:
          "The path to the summit is covered in loose stones that slide underfoot. ______ climbers wear heavy boots and keep well apart.",
        choices: ["Similarly,", "Still,", "Hence,", "That is,"],
        right: 2,
        why: "Put because in front: because loose stones slide underfoot, climbers wear heavy boots. The stones are the reason, so a result word fits, and hence means therefore. Still would make the heavy boots a surprise. The boots are not a second case like the stones, and not the loose stones said again.",
      },
    },
    {
      text: ASK,
      passage:
        "The town of Harlow wants every child to learn to swim before the age of ten. ______ the town offers free lessons at the lake every summer.",
      choices: ["To that end,", "Even so,", "Similarly,", "Previously,"],
      right: 0,
      why: "The first sentence gives a goal: every child can swim by ten. The free lessons are the step the town takes to reach the goal, so To that end fits. Free lessons are no surprise after that goal, so Even so fails. The lessons are not a second goal like the first, and nothing says the lessons came earlier.",
      twin: {
        text: ASK,
        passage:
          "The museum hopes to bring back visitors who have not come in years. ______ the museum is staying open until midnight on Fridays.",
        choices: ["In contrast,", "In other words,", "To this end,", "Nevertheless,"],
        right: 2,
        why: "The first sentence gives a goal: bring back old visitors. The late hours are the step the museum takes to reach the goal, so To this end fits. Nothing turns, so In contrast and Nevertheless fail. Late hours are an action, not the hope said again.",
      },
    },
  ],
  traps: [
    {
      name: "Backward cause",
      text: "The second sentence gives the reason for the first, not its result. A result word needs the first sentence to cause the second, in that order.",
    },
    {
      name: "Time is not cause",
      text: "One event came after another, but did not happen because of the first. If because makes no sense, do not choose a result word.",
    },
    {
      name: "No goal in sight",
      text: "To that end needs a goal in the sentence before, something a person or a group wants. With no goal there, choose another word.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Say because out loud",
    steps: [
      "Say because, then the first sentence, then the second sentence.",
      "If the two make no sense together, no cause and effect word can be right.",
      "If they make sense, check the other classes too. Passing the test does not prove a result word right.",
    ],
  },
  quiz: [
    {
      passage:
        "The bakery on Elm Street switched to a cheaper brand of flour last spring. ______ many of its regular customers complained that the bread no longer tasted as good.",
      text: "You have read both sentences. Which test tells you whether a result word could fit?",
      choices: [
        "Put because in front of the first sentence and see whether the two make sense together.",
        "Read only the second sentence again, since the blank is in it.",
        "Look for the choice that sounds the most formal.",
        "Check whether the second event came later than the first.",
      ],
      right: 0,
      why: "Because the bakery switched to a cheaper flour, customers complained about the bread. That makes sense, so a result word such as As a result could fit. Rereading only the second sentence throws away the cause. The most formal word may not match the meaning. A later event is not always a result: that is the **Time is not cause** trap.",
      subject: "reading",
    },
    {
      passage:
        "In 1883, the volcano Krakatoa threw so much ash and gas into the sky that less sunlight reached the ground. ______ temperatures in many parts of the world dropped the next year.",
      text: ASK,
      choices: ["Nevertheless,", "Similarly,", "Thus,", "For example,"],
      right: 2,
      why: "Put because in front: because less sunlight reached the ground, temperatures dropped. That makes sense, so Thus fits. Nevertheless would make the cold a surprise, but less sunlight should bring colder weather. The cold is what the ash and gas led to, not a second case like the first, so Similarly fails. The cold is also not one case of ash in the sky, so For example fails.",
      subject: "reading",
    },
    {
      passage:
        "The city planted hundreds of shade trees along Main Street last year. ______ the street had been one of the hottest spots in the city every summer, with almost no shade for people walking by.",
      text: "Leo filled the blank with As a result. Why is his choice wrong?",
      choices: [
        "The second sentence adds a similar point, so Likewise fits.",
        "The second sentence gives an example of the trees, so For example fits.",
        "The second sentence happens at the same time, so Meanwhile fits.",
        "The heat came before the trees and helps explain them, so Previously fits.",
      ],
      right: 3,
      why: "The verb had been shows the heat came first, before the trees. The heat is the reason for planting, not a result of the trees, so As a result is the **Backward cause** trap. Previously fits, since it points to an earlier time. Likewise needs a similar second point. For example needs a case of the trees. Meanwhile would put the hot summers at the same time as the planting.",
      subject: "reading",
    },
    {
      passage:
        "Each summer, students at the field school dig up, clean and label hundreds of pieces of broken pottery. ______ they learn how archaeologists handle fragile objects.",
      text: ASK,
      choices: ["In contrast,", "In doing so,", "To that end,", "Previously,"],
      right: 1,
      why: "The first sentence gives an action: digging up, cleaning and labeling pottery. The second tells what the action does for the students, so In doing so fits. The tempting To that end is the **No goal in sight** trap: the first sentence says what the students do, not what the students want. Nothing turns, so In contrast fails. The learning comes from the digging, not before the digging, so Previously fails.",
      subject: "reading",
    },
    {
      passage:
        "When beavers dam a stream, the water spreads into wide, shallow ponds that slow the spring floods. ______ the farms downstream lose less of their soil.",
      text: ASK,
      choices: ["In turn,", "Likewise,", "That is,", "Even so,"],
      right: 0,
      why: "The ponds slow the floods, and because the floods are slower, the farms lose less soil. One result leads to the next, and In turn can show the next result in a chain. Likewise would need a second case that is like the ponds. That is would need the same idea said again, but the soil of the farms is new. Even so would make the saved soil a surprise, and slower floods should save soil.",
      subject: "reading",
    },
  ],
};

export default lesson;
