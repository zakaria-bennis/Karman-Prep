import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "rw-inferring-from-findings",
  spot: "A short text ends in a blank, often after This suggests that or Therefore, and the blank is what the facts add up to.",
  rules: [
    "Fact + fact = the blank",
    "Must be true beats might be true",
    "A link is not a cause",
    "New case: put it inside the finding",
  ],
  figure: {
    kind: "passage",
    text: "In a survey of 120 parks in one city, parks with more trees had fewer litter complaints. But the parks with more trees also had more trash cans. So the survey shows a link, but not whether the trees or the trash cans made the difference.",
    marks: [
      { find: "120 parks in one city", tone: "blue", note: "Who was studied" },
      { find: "fewer litter complaints", tone: "green", note: "The finding" },
      { find: "more trash cans", tone: "red", note: "A second difference" },
      { find: "shows a link", tone: "gold", note: "The narrow claim" },
    ],
  },
  strategy: {
    name: "Add up, then stop",
    steps: [
      "Put each fact into plain words, and mark the words that turn the text, such as however.",
      "Finish the sentence yourself: what do the facts add up to?",
      "Pick the choice that says the same and goes no further than the facts.",
      "If the text brings in a new case, find the general finding and put the new case inside it.",
    ],
  },
  tries: [
    {
      text: "Which choice most logically completes the text?",
      passage:
        "Many people believe that cats cannot be trained to follow commands. In one study, however, shelter cats learned to sit and to come when called after just two weeks of short daily lessons with treats. This suggests that ______",
      choices: [
        "cats learn commands faster than dogs do.",
        "cats can never learn more than two commands.",
        "only shelter cats can be trained.",
        "cats may be more trainable than many people believe.",
      ],
      right: 3,
      why: "The study shows cats learning commands, which goes against the old belief, so the careful conclusion is that cats may be more trainable than people think. Nothing compares cats with dogs, the **Possible but unsupported** trap.",
      twin: {
        text: "Which choice most logically completes the text?",
        passage:
          "Many people think that teenagers learn best late at night, when the house is quiet. In one study, however, students who studied in the early evening remembered more the next day than students who studied after 11 p.m. This suggests that ______",
        choices: [
          "studying late at night may not be the best choice for teenagers.",
          "teenagers should never study after dinner.",
          "teenagers remember more when they study with music.",
          "the quiet of late night helps teenagers remember more.",
        ],
        right: 0,
        why: 'Early-evening studiers remembered more than late-night studiers, which goes against the old belief, so the careful conclusion is that late night may not be best. "Never after dinner" goes too far, the **Overreach** trap, and the last choice says the opposite of what the study found.',
      },
    },
    {
      text: "Which choice most logically completes the text?",
      passage:
        "In a survey of 200 adults, people who owned dogs walked more each day than people who did not. However, the dog owners also lived closer to parks than the other adults did. Therefore, the survey ______",
      choices: [
        "shows that owning a dog makes people walk more.",
        "cannot by itself show whether the dogs or the nearby parks explain the extra walking.",
        "proves that living near a park has no effect on walking.",
        "shows that everyone should get a dog.",
      ],
      right: 1,
      why: "The dog owners differed in two ways, dogs and nearby parks, so the survey cannot tell which one explains the walking. Saying dogs cause it is the **Cause from a link** trap, and telling everyone to get a dog is the **Overreach** trap.",
      twin: {
        text: "Which choice most logically completes the text?",
        passage:
          "In a study of 120 workers, those who worked in offices with plants reported less stress. However, the offices with plants also had more windows than the offices without them. Therefore, the study ______",
        choices: [
          "proves that windows have no effect on stress.",
          "shows that every office should be filled with plants.",
          "shows that plants lower workers' stress.",
          "cannot by itself show whether the plants or the windows explain the lower stress.",
        ],
        right: 3,
        why: "The offices with plants also had more windows, so the study cannot tell which one lowered stress. Saying plants did it is the **Cause from a link** trap, and filling every office with plants is the **Overreach** trap.",
      },
    },
    {
      text: "Which choice most logically completes the text?",
      passage:
        "Psychologists have found that people judge a task as harder when its instructions are printed in letters that are difficult to read, even though the task itself does not change. A recipe website plans to test this finding. Half of its visitors will see a soup recipe in clear, plain letters, and the other half will see the same recipe in thin, curly letters that are difficult to read. If the finding holds for recipes, visitors who see the curly letters will likely ______",
      choices: [
        "cook the soup more quickly than the other visitors do.",
        "expect the soup to be harder to make than the other visitors do.",
        "decide that the soup tastes worse than other soups.",
        "find the recipe easier to follow than the other visitors do.",
      ],
      right: 1,
      why: "The general finding: letters that are difficult to read make a task seem harder. The new case: curly letters, and the task of making soup. So those visitors will expect the soup to be harder to make. Easier to follow turns the finding around. Cooking time and taste are not part of the finding, the **Possible but unsupported** trap.",
      twin: {
        text: "Which choice most logically completes the text?",
        passage:
          "Researchers have found that shoppers who are given a short deadline tend to compare fewer products before they buy. An online shoe store will use this finding in an experiment. For one week, half of its customers will see a sale that ends in an hour, and the other half will see the same sale with no end time. If the finding holds for this store, customers who see the sale that ends in an hour will likely ______",
        choices: [
          "look at more pairs of shoes before buying than the other customers do.",
          "return their shoes more often than the other customers do.",
          "pay a higher price for their shoes than the other customers do.",
          "look at fewer pairs of shoes before buying than the other customers do.",
        ],
        right: 3,
        why: "The general finding: a short deadline means fewer products compared. The new case: a sale that ends in an hour is a short deadline, and the products are shoes. So those customers will look at fewer pairs. More pairs turns the finding around. Returns and prices are not part of the finding, the **Possible but unsupported** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Overreach",
      text: "The choice stretches from some to all, from mice to people, or from one week to forever. Hold every choice to who was studied and what was measured.",
    },
    {
      name: "Cause from a link",
      text: "Two things go together, so the choice says one causes the other. Look for a second difference between the groups that could explain the result.",
    },
    {
      name: "Possible but unsupported",
      text: "The choice sounds reasonable in real life, but nothing in the text gives a reason for it. If you need an outside fact to defend the choice, cross it out.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Finish the sentence first",
    steps: [
      "Cover the choices. Say the facts in one line: because of this and this, ______.",
      "Fill the blank with the smallest claim that fits.",
      "Hold each choice to one test: if the text is true, must this be true too?",
    ],
  },
  quiz: [
    {
      passage:
        "A museum's paintings began to fade. Staff listed three possible causes: sunlight from a new window, heat from the lights, or damp air. They covered the window, and the fading went on. They measured the air and found it dry. This suggests that the fading is most likely caused by ______",
      text: "Which choice most logically completes the text?",
      choices: [
        "sunlight from the new window.",
        "damp air in the gallery.",
        "heat from the lights.",
        "the age of the paint.",
      ],
      right: 2,
      why: "Rule causes out until one is left. Covering the window did not stop the fading, so sunlight is out. The air was dry, so damp air is out. Heat from the lights is the cause left standing. The age of the paint is the possible but unsupported trap: the text never raises it. Sunlight and damp air go against what the staff's tests showed.",
      subject: "reading",
    },
    {
      passage:
        "Researchers fed 30 young honeybees sugar water mixed with a plant extract for two weeks. In a maze test, these bees found the food station faster than bees fed plain sugar water. The researchers concluded that the extract ______",
      text: "Which choice most logically completes the text?",
      choices: [
        "improves memory in all insects.",
        "will help people learn new tasks faster.",
        "works better than any other food for bees.",
        "may help young honeybees find food in a maze.",
      ],
      right: 3,
      why: "Shrink the claim to the finding. Measured: time to find food in a maze. Group: 30 young honeybees. Found: the extract bees were faster. So the extract may help young honeybees find food in a maze. All insects and people go past the group that was tested, and better than any other food goes past plain sugar water, the only food in the comparison: the **Overreach** trap.",
      subject: "reading",
    },
    {
      passage:
        "Studies of several languages suggest that people remember a word better when they have said the word aloud than when they have only read it silently. In a language class, one group of students read a list of 30 Portuguese words silently, and a second group read the same list aloud. The next day, the teacher tested both groups. If the class follows the pattern of the earlier studies, the second group ______",
      text: "Which choice most logically completes the text?",
      choices: [
        "will have remembered more of the words than the first group.",
        "will have needed more time to read the list than the first group.",
        "will have remembered all 30 of the words.",
        "will have remembered fewer of the words than the first group.",
      ],
      right: 0,
      why: "The general finding: saying a word aloud helps people remember the word. The second group read aloud, so the second group should remember more. All 30 words goes past the finding, which says better, not perfectly: the **Overreach** trap. Reading time is possible but unsupported, since the finding is about memory. Fewer words turns the finding around.",
      subject: "reading",
    },
    {
      passage:
        "Archaeologists studying a village abandoned about 900 years ago first assumed that a long drought drove its people away. But soil layers from that time show normal rainfall, and the village's storage pits still held large amounts of grain. Meanwhile, a new village with the same style of pottery appeared about 20 kilometers away in the same years. These findings suggest that the villagers ______",
      text: "Which choice most logically completes the text?",
      choices: [
        "died out after their crops failed during the drought.",
        "most likely moved to a nearby site for some reason other than drought.",
        "were forced out by a rival group that took over the village.",
        "proved that droughts never caused villages to be abandoned.",
      ],
      right: 1,
      why: "Chain the facts. Normal rainfall and full grain pits rule out drought and hunger. A new village with the same pottery appeared nearby at the same time. Add them up: the people likely moved there, and drought was not the reason. A rival group is possible but unsupported, since the text never mentions one. Dying out in a drought goes against the soil and the grain. Proving that droughts never cause villages to be abandoned stretches one village to all of them: the **Overreach** trap.",
      subject: "reading",
    },
    {
      passage:
        "Ecologists counted songbirds in 24 forest patches in one region. Patches that had been logged within the past ten years held about half as many nesting pairs as patches left alone. Yet the logged patches were also, on average, much closer to busy roads, and road noise is known to drive some songbirds away. The ecologists concluded that their survey ______",
      text: "Which choice most logically completes the text?",
      choices: [
        "shows that logging cuts songbird numbers in half in forests everywhere.",
        "proves that road noise, not logging, explains why fewer songbirds nest there.",
        "shows that songbirds prefer forest patches close to busy roads.",
        "cannot on its own show how much of the drop is due to logging rather than road noise.",
      ],
      right: 3,
      why: "Shrink to the finding. Logged patches had fewer nesting pairs, but they were also near noisy roads. Two differences and one result, so the survey cannot separate them. Logging cutting numbers in forests everywhere is overreach and cause from a link at once. Proving road noise is the cause makes the same cause from a link mistake in the other direction. Songbirds preferring busy roads is the opposite of the counts.",
      subject: "reading",
    },
  ],
};

export default lesson;
