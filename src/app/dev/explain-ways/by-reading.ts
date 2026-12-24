// Reading questions settled a part at a time (founder, 2026-12-23: "I kind of want to see each one"). The
// parts of the claim, or of the text, take a color, and a choice shows the same color where it matches.
import argument from "../explanation-layouts/skills/rw-completing-an-argument.json";
import evidence from "../explanation-layouts/skills/rw-evidence-from-a-text.json";
import role from "../explanation-layouts/skills/rw-function-of-a-sentence.json";
import purpose from "../explanation-layouts/skills/rw-main-purpose.json";
import table from "../explanation-layouts/skills/rw-reading-tables.json";
import texts from "../explanation-layouts/skills/rw-responding-across-texts.json";
import { bare, cut, type Lesson } from "./types";

/** Main purpose: the point of the whole text, against choices that add a claim or keep to one detail. */
export const PURPOSE: Lesson = {
  name: "Purpose",
  sample: bare(purpose, { title: "Maps and north" }),
  passage: [
    cut(
      "Most maps we see {north:put north at the top}, and it is easy to assume that a map simply has to work that way. {nature:Nothing in nature requires it.} {maps:Many medieval European maps put east at the top, and many early Islamic maps put south there. Each arrangement made sense to the people who used it.} {top:North at the top} is {habit:a habit we have inherited}, {fact:not a fact about the world}."
    ),
  ],
  choices: {
    A: cut("{a1:To explain why} medieval European mapmakers put east at the top of their maps"),
    B: cut("To argue that mapmakers {b1:should stop putting north at the top of maps}"),
    C: cut("{c1:To compare the accuracy of maps} made in different parts of the world"),
    D: cut(
      "To show that {d1:a familiar feature of maps} is {d2:a custom} {d3:rather than a necessity}"
    ),
  },
  wrong: {
    A: {
      say: "The European maps are only one example. The main point is that north at the top is {2:a habit} and {3:not a fact about the world}. The text also never explains why medieval mapmakers put east at the top.",
      at: { tint: { a1: "no", habit: 2, fact: 3 } },
    },
    B: {
      say: "The text says that a map does not have to put north at the top, but never says that mapmakers should stop. Choice B turns {2:a habit} into a mistake that someone has to fix.",
      at: { tint: { b1: "no", habit: 2, fact: 3 } },
    },
    C: {
      say: "The text mentions maps from different places, but never says which maps were more accurate. The maps are compared only by the direction at the top.",
      at: { tint: { c1: "no", habit: 2, fact: 3 } },
    },
  },
  stops: [
    {
      lead: "Find the main point",
      say: "The last sentence says what the whole text leads to: north at the top is {2:a habit} and {3:not a fact about the world}. The older maps are examples that support the point.",
      tint: { habit: 2, fact: 3 },
      gray: ["maps"],
    },
    {
      lead: "Rule out claims that the text never makes",
      say: "The text never tells mapmakers to change their maps, so choice B is out. The text never compares how accurate the maps were, so choice C is out.",
      tint: { habit: 2, fact: 3, b1: "no", c1: "no" },
      out: ["B", "C"],
    },
    {
      lead: "Rule out the choice about one detail",
      say: "Choice A is about the European maps, which are only one example. The text also never explains why those maps put east at the top, so choice A is out.",
      tint: { habit: 2, fact: 3, a1: "no" },
      out: ["A", "B", "C"],
    },
    {
      lead: "Match the choice that is left",
      say: "Every part of choice D is in the text. The familiar feature is {1:north at the top}, a custom is {2:a habit}, and “rather than a necessity” means {3:not a fact about the world}.",
      tint: { north: 1, top: 1, nature: 3, habit: 2, fact: 3, d1: 1, d2: 2, d3: 3 },
      out: ["A", "B", "C"],
    },
  ],
  next: "Say the main point in your own words before you read the choices. Then rule out any choice that adds a claim or covers only one detail.",
};

/** What a sentence does: the sentence, the one before and the one after each have a color. */
export const ROLE: Lesson = {
  name: "Function",
  sample: bare(role, { title: "The good coat" }),
  passage: [
    cut("The following text is from Ida Marlowe's 1926 short story “The Good Coat.”"),
    cut(
      "{before:My aunt Odile owned four hundred books and had lent out, by her own count, none.} {_this:She was generous in every other way.} {after:She fed the neighbors' dogs, paid the paperboy double when it rained, and once gave a stranger her good coat at a tram stop.} But let a guest's hand drift toward the shelves, and she would appear beside him with a plate of cake, asking whether he had seen the garden."
    ),
  ],
  choices: {
    A: cut("It makes {a1:a general statement} that {a2:the sentence after it illustrates}."),
    B: cut("It gives {b1:the reason for the behavior} described in the sentence before it."),
    C: cut("It offers {c1:an example of the behavior} described in the sentence before it."),
    D: cut("It presents an opinion of Odile that {d1:the rest of the text shows to be mistaken}."),
  },
  wrong: {
    B: {
      say: "{3:The sentence before} says that Odile never lent a book. Being generous {1:in every other way} does not explain why she kept her books to herself, so the underlined sentence gives no reason.",
      at: { tint: { before: 3, this: 1, b1: "no" } },
    },
    C: {
      say: "{3:The sentence before} says that Odile never lent a book. The underlined sentence says that she was generous {1:in every other way}, which is a contrast with keeping books to herself, not an example.",
      at: { tint: { before: 3, this: 1, c1: "no" } },
    },
    D: {
      say: "The rest of the text agrees that Odile was generous. {2:The sentence after} lists three generous acts, and “every other way” already sets her books apart.",
      at: { tint: { this: 1, after: 2, d1: "no" } },
    },
  },
  stops: [
    {
      lead: "Say what the underlined sentence does",
      say: "The underlined sentence {1:makes a general statement}: Odile was generous in every way except with her books. The sentence names no particular act of generosity.",
      tint: { this: 1 },
    },
    {
      lead: "Check the sentence before",
      say: "{3:The sentence before} says that Odile never lent a book, and the underlined sentence contrasts with that behavior. The underlined sentence neither explains the behavior nor gives an example, so choices B and C are out.",
      tint: { before: 3, this: 1, b1: "no", c1: "no" },
      out: ["B", "C"],
    },
    {
      lead: "Check the sentence after",
      say: "{2:The sentence after} lists three generous acts: feeding dogs, paying extra, and giving away a coat. The acts show that the statement is true, so choice D is out and choice A is correct.",
      tint: { this: 1, after: 2, a1: 1, a2: 2, d1: "no" },
      out: ["B", "C", "D"],
    },
  ],
  next: "Say what the underlined sentence does in your own words. Then check what each choice claims about the sentences around the underlined sentence, or about the rest of the text.",
};

/** Two texts: the first author's idea in one color wherever it stands, what the second adds in another. */
export const TEXTS: Lesson = {
  name: "Two texts",
  sample: bare(texts, { title: "City finches" }),
  passage: [
    cut(
      "Finches in the city of Port Sella sing at a higher pitch than finches of the same kind in the countryside. {cause:The reason is traffic.} Engines rumble low, and a low song would be lost beneath them, so the city birds have shifted to notes that carry over the noise."
    ),
  ],
  second: [
    cut(
      "No cars are allowed in the old quarter of Port Sella, yet {higher:the finches there also sing higher than country finches}, though not as high as those beside the main roads. The old quarter is all stone. {walls:Low notes bounce off its walls and blur together, while high notes stay clear.} {agrees:Traffic clearly matters}, but {adds:the walls seem to matter too}."
    ),
  ],
  choices: {
    A: cut(
      "By agreeing that engine noise {a1:fully explains} why the city's finches sing as they do"
    ),
    B: cut(
      "By {b1:accepting that noise plays a part} but adding that {b2:hard surfaces also favor higher songs}"
    ),
    C: cut(
      "By {c1:questioning whether the city's finches really do sing higher} than country finches"
    ),
    D: cut(
      "By {d1:rejecting the explanation}, since finches sing high even where there are no cars"
    ),
  },
  wrong: {
    A: {
      say: "The author of Text 2 accepts {1:traffic} as one cause, but not as the only cause. “Fully explains” leaves no room for {2:the walls}.",
      at: { tint: { cause: 1, agrees: 1, adds: 2, a1: "no" } },
    },
    C: {
      say: "The author of Text 2 says that finches sing higher even in the old quarter. The two authors differ about what causes the higher songs, not about whether the songs are higher.",
      at: { tint: { c1: "no" }, good: ["higher"] },
    },
    D: {
      say: "The old quarter has no cars, but the author of Text 2 still says that {1:traffic clearly matters}. The author adds {2:a second cause} and does not reject the first cause.",
      at: { tint: { cause: 1, agrees: 1, adds: 2, d1: "no" } },
    },
  },
  stops: [
    {
      lead: "Find the explanation in Text 1",
      say: "The author of Text 1 names one cause for the higher songs, which is {1:traffic}.",
      tint: { cause: 1 },
    },
    {
      lead: "Find the response in Text 2",
      say: "The author of Text 2 agrees that {1:traffic matters}, and then adds {2:a second cause}. Stone walls blur low notes, while high notes stay clear.",
      tint: { cause: 1, agrees: 1, walls: 2, adds: 2 },
    },
    {
      lead: "Rule out choices that miss the agreement",
      say: "Text 2 says that the city's finches do sing higher, so choice C is out. Text 2 also says that {1:traffic matters}, so the author does not reject the explanation, and choice D is out.",
      tint: { cause: 1, agrees: 1, walls: 2, adds: 2, c1: "no", d1: "no" },
      out: ["C", "D"],
    },
    {
      lead: "Rule out the choice that misses the second cause",
      say: "“Fully explains” leaves no room for {2:the walls}, so choice A is out. Choice B has both parts of the response: noise {1:plays a part}, and hard surfaces {2:matter too}.",
      tint: { cause: 1, agrees: 1, walls: 2, adds: 2, a1: "no", b1: 1, b2: 2 },
      out: ["A", "C", "D"],
    },
  ],
  next: "Before you read the choices, decide whether the author accepts, rejects, or partly accepts the other author's idea. If the author partly accepts the idea, rule out choices that show complete agreement or complete rejection.",
};

/** Evidence: the claim has parts, and the quotation has to show every one. */
export const EVIDENCE: Lesson = {
  name: "Evidence",
  sample: bare(evidence, { title: "Forty words a minute" }),
  stem: cut(
    "“Forty Words a Minute” is a 1906 short story by Clara Whitlow. In the story, Ruth is {g1:proud of her new job at the telegraph office} but {g2:uneasy about leaving her father to manage the farm alone}."
  ),
  ask: cut(" Which quotation from “Forty Words a Minute” most effectively illustrates the claim?"),
  choices: {
    A: cut(
      "“By the end of the month Ruth could send forty words a minute, and the manager told her he had never had a quicker hand.”"
    ),
    B: cut(
      "“‘{b1:You are not to fret about me},’ her father said, and he lifted the milk cans by himself to show how little he needed help.”"
    ),
    C: cut(
      "“{c1:The road to the telegraph office ran past the farm, and in spring the mud was deep enough to hold a cart to its axles}.”"
    ),
    D: cut(
      "“{d1:Ruth showed her company badge to every neighbor on the road}, and at each gate {d2:she asked whether anyone could spare an hour for her father's hay}.”"
    ),
  },
  wrong: {
    A: {
      say: "The manager praises Ruth's speed, but the quotation does not say how Ruth feels about the job. The quotation also never mentions her father or the farm, so nothing shows that Ruth is {2:uneasy}.",
      at: { tint: { g1: 1, g2: 2 } },
    },
    B: {
      say: "Her father's words suggest that Ruth {2:worries about him}, but the quotation says nothing about her job. The claim also says that Ruth is {1:proud of her new job}.",
      at: { tint: { g1: 1, g2: 2, b1: 2 } },
    },
    C: {
      say: "Choice C describes a muddy road between the farm and the telegraph office, but the quotation shows nothing about how Ruth feels about her job or her father.",
      at: { tint: { g1: 1, g2: 2, c1: "no" } },
    },
  },
  stops: [
    {
      lead: "Split the claim into parts",
      say: "The claim says that Ruth has two feelings: she is {1:proud of her new job}, but she is {2:uneasy about leaving her father}. The right quotation has to show both feelings.",
      tint: { g1: 1, g2: 2 },
    },
    {
      lead: "Check each choice for pride",
      say: "In choice D, Ruth {1:shows her badge to every neighbor}. In choice A, the manager's praise might make Ruth proud, so keep choice A for now. Choices B and C say nothing about pride in the job, so both are out.",
      tint: { g1: 1, d1: 1 },
      out: ["B", "C"],
    },
    {
      lead: "Check the choices that are left for worry",
      say: "In choice D, Ruth {2:asks neighbors to help her father}, which shows that she is uneasy about leaving him alone. Choice A never mentions her father, so choice A is out and choice D is correct.",
      tint: { g1: 1, g2: 2, d1: 1, d2: 2 },
      out: ["A", "B", "C"],
    },
  ],
  next: "Split the claim into parts and check every quotation for each part, because a quotation that shows only one part of the claim is not enough.",
};

/** A table: the numbers in a choice against the cells they come from. */
export const TABLE: Lesson = {
  name: "Table",
  sample: bare(table, { title: "Audio guides" }),
  passage: [
    [
      ...cut(
        "To learn whether an audio guide changes how people move through a museum, researcher Tomas Reyle timed visitors in four galleries, first without the guide and then with it. He concluded that the guide made {claim:the biggest difference in the galleries where visitors had been spending the least time}. For example, "
      ),
      { blank: true },
    ],
  ],
  choices: {
    A: cut(
      "visitors with the guide spent an average of 18 minutes in the armor gallery, more than in any other gallery."
    ),
    B: cut(
      "visitors spent an average of 4 minutes {b1:in the map gallery without the guide} but 15 minutes {b2:in the portrait gallery with it}."
    ),
    C: cut(
      "the average visit rose from 4 {c1:to 14 minutes} in the map gallery but only {c2:from 14 to 15 minutes in the portrait gallery}."
    ),
    D: cut(
      "the average visit rose {d1:from 2 to 9 minutes in the coin gallery} but only {d2:from 14 to 15 minutes in the portrait gallery}."
    ),
  },
  wrong: {
    A: {
      say: "The armor gallery does have the longest average visit with the guide. The conclusion is about how much the guide {1:changed} visits, and choice A never gives the time without the guide.",
      at: { tint: { claim: 1 }, cells: { "0:2": "good" } },
    },
    B: {
      say: "Choice B compares one gallery without the guide to a different gallery with the guide. The two numbers do not show how much the guide {1:changed} visits to either gallery.",
      at: { tint: { claim: 1, b1: "no", b2: "no" }, cells: { "2:1": "good", "3:2": "good" } },
    },
    C: {
      say: "Choice C misreads the table. The average visit to the map gallery rose from 4 to 10 minutes, not from 4 to 14 minutes.",
      at: {
        tint: { claim: 1, c1: "no", c2: 2 },
        cells: { "2:1": "good", "2:2": "good", "3:1": 2, "3:2": 2 },
      },
    },
  },
  stops: [
    {
      lead: "Find what the example has to show",
      say: "The conclusion says that the guide made {1:the biggest difference where visits had been shortest}. The example has to show a big change in a short visit, compared with a small change in a long visit.",
      tint: { claim: 1 },
    },
    {
      lead: "Find both changes in the table",
      say: "Without the guide, visits were shortest in {1:the coin gallery}, where the average rose by 7 minutes, from 2 to 9. Visits to {2:the portrait gallery} were already long, and the average rose by only 1 minute, from 14 to 15.",
      tint: { claim: 1 },
      cells: { "1:0": 1, "1:1": 1, "1:2": 1, "3:0": 2, "3:1": 2, "3:2": 2 },
    },
    {
      lead: "Rule out choices that do not show one gallery's change",
      say: "Choice A gives only the time with the guide. Choice B compares two different galleries. Neither choice shows how the guide changed visits to one gallery, so both are out.",
      tint: { claim: 1, b1: "no", b2: "no" },
      out: ["A", "B"],
    },
    {
      lead: "Check the numbers in the choices that are left",
      say: "The table gives 10 minutes for the map gallery with the guide, not 14, so choice C is out. In choice D, the numbers for {1:the coin gallery} and {2:the portrait gallery} both match the table.",
      tint: { claim: 1, c1: "no", c2: 2, d1: 1, d2: 2 },
      cells: { "1:1": 1, "1:2": 1, "3:1": 2, "3:2": 2, "2:2": "good" },
      out: ["A", "B", "C"],
    },
  ],
  next: "Decide what the numbers have to show before you look at the table. Then rule out choices that show something else, and check the numbers only in the choices that are left.",
};

/** Finishing an argument: each fact in a color, and the one conclusion that fits all of them. */
export const ARGUMENT: Lesson = {
  name: "Argument",
  sample: bare(argument, { title: "The Varnas map" }),
  passage: [
    [
      ...cut(
        "A small painted map of the coast of Varnas has long been credited to {died:Piet Hallund, a sailor who died in 1611}. Among the landmarks on the map is {plan:the lighthouse at Cape Orn, which was first planned in 1632}, after a shipwreck, and finished in 1640. Experts have looked for signs that the lighthouse was painted in later and {same:have found none: it is in the same paint, and under the same varnish, as everything around it}. These facts suggest that the map "
      ),
      { blank: true },
    ],
  ],
  choices: {
    A: cut("is {a1:a less accurate picture of the coast than other maps} of its time."),
    B: cut("was painted {b1:before anyone had thought of building the lighthouse}."),
    C: cut("was made by {c1:someone other than Hallund}."),
    D: cut("was {d1:begun by Hallund} and {d2:finished by another painter}."),
  },
  wrong: {
    A: {
      say: "The text never mentions other maps of the coast or says how accurate this map is. The facts are about who painted the map and when the map was painted.",
      at: { tint: { died: 1, plan: 2, same: 3, a1: "no" } },
    },
    B: {
      say: "The map shows the lighthouse, which was {2:first planned in 1632}. Experts found {3:no sign that the lighthouse was painted in later}, so the map was not painted before the plan.",
      at: { tint: { plan: 2, same: 3, b1: "no" } },
    },
    D: {
      say: "The lighthouse is in {3:the same paint as everything around the lighthouse}, so the map was not painted in two stages. Hallund {1:died in 1611}, before the lighthouse was {2:first planned}, so he could not have begun this map.",
      at: { tint: { died: 1, plan: 2, same: 3, d1: "no" } },
    },
  },
  stops: [
    {
      lead: "Compare the dates",
      say: "Hallund {1:died in 1611}, but the lighthouse was {2:first planned in 1632}. Hallund could not have painted a lighthouse that nobody had planned yet.",
      tint: { died: 1, plan: 2 },
    },
    {
      lead: "Ask whether the lighthouse was added later",
      say: "Another painter could have added the lighthouse to an older map, but experts {3:found no sign of a later addition}. The facts suggest that the whole map was painted after the lighthouse was planned.",
      tint: { died: 1, plan: 2, same: 3 },
    },
    {
      lead: "Rule out choices that do not fit the facts",
      say: "Choice B puts the map before {2:the plan for the lighthouse}. Choice D needs two stages of painting, but experts {3:found no sign of a later addition}. The text never compares this map with other maps, so all three choices are out.",
      tint: { died: 1, plan: 2, same: 3, a1: "no", b1: "no", d1: "no" },
      out: ["A", "B", "D"],
    },
    {
      lead: "Put the facts together",
      say: "The whole map was painted in {2:1632} or later, and Hallund {1:died in 1611}. Someone else must have made the map, so choice C is correct.",
      tint: { died: 1, plan: 2, same: 3 },
      good: ["c1"],
      out: ["A", "B", "D"],
    },
  ],
  next: "Decide what the facts suggest together before you read the choices. The right choice fits every fact and makes no claim that the facts do not support.",
};
