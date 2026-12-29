import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "rw-verb-tense",
  spot: "The choices are one verb in different tenses, such as floods, flooded, has flooded, had flooded and will flood.",
  rules: [
    "Past: landed",
    "Past up to now: has studied",
    "Earlier of two past events: had passed",
    "Future: will open",
  ],
  figure: {
    kind: "timeline",
    events: [
      { label: "the storm passes", at: "earlier past", verb: "had passed" },
      { label: "the rescue boat arrives", at: "past", verb: "arrived" },
      { label: "the town rebuilds, up to today", at: "now", verb: "has rebuilt" },
      { label: "a new seawall opens", at: "future", verb: "will open" },
    ],
  },
  strategy: {
    name: "Follow the timeline",
    steps: [
      "Find the time words: a date, since, by the time, next year.",
      "Look at the other verbs nearby and note their time.",
      "A fact or a habit takes the present. Use has or have for past up to now, and had for the earlier of two past events.",
      "Cross out every choice that jumps to the wrong time.",
    ],
  },
  tries: [
    {
      text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
      passage:
        "Mr. Lee started teaching piano in 2012. Since then, he ______ more than two hundred students, and several of them now play in the city orchestra.",
      choices: ["teaches", "had taught", "has taught", "will teach"],
      right: 2,
      why: "Since then runs from a past moment up to now, so it calls for has taught. Had taught would place it before some other past event, the **Wrong timeline** trap, and teaches ignores the time word, the **Missed time word** trap.",
      twin: {
        text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
        passage:
          "The town began recycling glass in 2018. Since that year, it ______ enough bottles to fill two swimming pools.",
        choices: ["has collected", "collects", "had collected", "will collect"],
        right: 0,
        why: "Since that year runs from 2018 up to now, so it calls for has collected. Had collected would place it before another past event, the **Wrong timeline** trap.",
      },
    },
    {
      text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
      passage:
        "When Maria opened her locker after lunch, she saw that someone ______ a birthday card inside it.",
      choices: ["had left", "leaves", "has left", "will leave"],
      right: 0,
      why: "Someone left the card before Maria opened her locker, an earlier past event, so it takes had left. Has left would tie it to the present, the **Wrong timeline** trap.",
      twin: {
        text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
        passage:
          "When the hikers reached the cabin, they found that a bear ______ the door down during the night.",
        choices: ["knocks", "had knocked", "has knocked", "will knock"],
        right: 1,
        why: "The bear knocked the door down before the hikers reached the cabin, an earlier past event, so it takes had knocked. Has knocked would tie it to the present, the **Wrong timeline** trap.",
      },
    },
    {
      text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
      passage:
        "Sea otters live along rocky coasts. They eat clams and crabs, and they ______ the shells open with stones.",
      choices: ["cracked", "had cracked", "were cracking", "crack"],
      right: 3,
      why: "Live and eat are in the present and say what sea otters always do. The next verb goes with them: crack. The other three jump to the past, and nothing in the text is past.",
      twin: {
        text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
        passage:
          "Every spring, the river floods the valley. The water ______ rich soil behind, and farmers plant in it once the ground dries.",
        choices: ["leaves", "left", "had left", "was leaving"],
        right: 0,
        why: "Floods and plant are in the present and say what happens every spring. The next verb goes with them: leaves. The other three jump to the past, and nothing in the text is past.",
      },
    },
  ],
  traps: [
    {
      name: "Wrong timeline",
      text: "A side clause can have its own time, such as <i>which stands today</i>. Match the main timeline of the text, not the nearest verb.",
    },
    {
      name: "Fancy tense",
      text: "Had been or will have sound careful, but they need a reason. With no second event or time word, the plain tense is right.",
    },
    {
      name: "Missed time word",
      text: "Since with a date asks for has or have. By the time, about the past, usually asks for had. With before, had is possible, but the plain past can be right too.",
    },
  ],
  quiz: [
    {
      passage:
        "By the time the firefighters arrived at the old barn, the neighbors ______ most of the horses to a field across the road. Thanks to their quick work, no animals were hurt.",
      text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
      choices: ["move", "have moved", "will move", "had moved"],
      right: 3,
      why: "Find the time words: by the time, with arrived in the past. The neighbors moved the horses before the firefighters arrived, so the moving is the earlier of two past events and takes had: had moved. The tempting have moved is the **Missed time word** trap, since has and have reach up to now, not to a past moment. Move is present, and will move is future.",
      subject: "reading",
    },
    {
      passage:
        "Before the bridge opened in 1937, ferries ______ people across the bay, a trip that took about half an hour each way in good weather.",
      text: "The choices for the blank are carry, have carried, had carried and will carry. What should you do first?",
      choices: [
        "Find the time words, before and 1937, that set the timeline.",
        "Pick carry, since ferries still cross many bays today.",
        "Pick the longest verb form, since it sounds the most careful.",
        "Read only the words after the blank, people across the bay.",
      ],
      right: 0,
      why: "Start with the time words. Before the bridge opened in 1937 puts the ferry trips in the past, earlier than the opening, so the answer is had carried. Picking carry because ferries still run today is the **Wrong timeline** trap. Picking the longest form is the **Fancy tense** trap; it only works here because of the time words. Reading only the words after the blank skips the time words completely.",
      subject: "reading",
    },
    {
      passage:
        "On opening day last Saturday, more than 3,000 visitors ______ the museum's new dinosaur hall, where a full skeleton of a long-necked dinosaur stands almost three stories tall.",
      text: "A student chose tour, because the nearby verb stands is in the present. Why is that choice wrong?",
      choices: [
        "Stands should be stood, so that both verbs are in the past.",
        "The blank needs had toured, because the visit came first.",
        "Stands describes the skeleton today; last Saturday puts the visit in the past.",
        "The blank needs will tour, because the hall has just opened.",
      ],
      right: 2,
      why: "Follow the main timeline: on opening day last Saturday is past, so the visitors toured the hall. Stands is in a side clause about the skeleton, which still stands today, so it keeps its own time. The student fell for the **Wrong timeline** trap. Changing stands to stood would wrongly suggest the skeleton is gone. Had toured is a Fancy tense with no second past event. Will tour points to the future.",
      subject: "reading",
    },
    {
      text: "In which sentence does the blank need a form with has, such as has grown?",
      choices: [
        "In 1850, the town ______ to about 2,000 people.",
        "Since the new factory opened, the town ______ to twice its old size.",
        "By the time the railroad arrived, the town ______ to nearly 5,000 people.",
        "If the new mall is built, the town ______ even larger in the next ten years.",
      ],
      right: 1,
      why: "Look for the time words in each sentence. Since the new factory opened runs from a past moment up to now, so it needs has grown. In 1850 is a finished past time, so it needs grew. By the time the railroad arrived marks an earlier past event, so it needs had grown. If the mall is built points ahead, so it needs will grow.",
      subject: "reading",
    },
    {
      passage:
        "For centuries, sailors told stories of a ship that sank somewhere off the island's rocky coast. Divers searched for it again and again with no luck. Then, in 2019, a team using sonar found the wreck in deep water. Tests showed that its wooden hull ______ on the sea floor for nearly 300 years before the team's discovery.",
      text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
      choices: ["rests", "will rest", "had rested", "has rested"],
      right: 2,
      why: "Follow the timeline. The discovery came in 2019, in the past, and the resting came before it: for nearly 300 years before the team's discovery. The earlier of two past events takes had, so had rested fits. The tempting has rested is the **Missed time word** trap: has reaches up to now, but before the team's discovery stops the clock in 2019. Rests is present, and will rest is future.",
      subject: "reading",
    },
  ],
};

export default lesson;
