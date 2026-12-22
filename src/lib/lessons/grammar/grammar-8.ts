// Grammar 8: Apostrophes and pronouns.
import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "g8-owner",
    title: "'s for one owner, s' for several",
    steps: [
      {
        do: "sort",
        say: "An apostrophe shows that something **belongs** to someone.",
        ask: "Look at where it stands. How many owners?",
        bins: ["One owner", "Several"],
        cards: [
          { text: "the dog's bowl", bin: 0, no: "The apostrophe comes before the s: one dog." },
          { text: "the dogs' bowl", bin: 1, no: "The apostrophe comes after the s: several dogs." },
          {
            text: "my sisters' room",
            bin: 1,
            no: "The apostrophe comes after the s: several sisters.",
          },
          {
            text: "my sister's room",
            bin: 0,
            no: "The apostrophe comes before the s: one sister.",
          },
        ],
        why: "Before the s, one owner. After the s, several.",
      },
      {
        do: "fill",
        say: "Count the owners first.",
        text: "All three [] bikes were stolen.",
        tiles: ["brother's", "brothers'", "brothers"],
        right: 1,
        no: [
          "That is one brother. There are three.",
          null,
          "The bikes belong to them, so there has to be an apostrophe.",
        ],
        why: "Three brothers, and the bikes are theirs: brothers'.",
      },
      {
        do: "fill",
        say: "If nothing belongs to it, there is **no apostrophe**.",
        text: "Two [] landed on the pond.",
        tiles: ["heron's", "herons'", "herons"],
        right: 2,
        no: [
          "What belongs to the heron here? Nothing. So no apostrophe.",
          "What belongs to the herons here? Nothing. So no apostrophe.",
          null,
        ],
        why: "Two birds, and they own nothing in this sentence. A plain plural.",
      },
      {
        do: "fill",
        say: "Some plurals do not end in s. Those take **'s**.",
        text: "The [] coats hung by the door.",
        tiles: ["childrens'", "children's", "childrens"],
        right: 1,
        no: [
          "Children is already the plural, so childrens is not a word.",
          null,
          "Children is already the plural, so childrens is not a word.",
        ],
        why: "Children is the plural. Then 's, as with any word that does not end in s.",
      },
    ],
  },
  {
    id: "g8-its",
    title: "Its, their and whose own things. It's, they're and who's are two words",
    steps: [
      {
        do: "fill",
        say: "**It's** always means it is.",
        ask: "Read it as two words to check.",
        text: "The turtle pulled [] head into its shell.",
        tiles: ["it's", "its", "its'"],
        right: 1,
        no: ["The turtle pulled it is head? No.", null, "Its' is never a word."],
        why: "The head belongs to the turtle. Its owns, with no apostrophe.",
      },
      {
        do: "fill",
        say: "**They're** always means they are.",
        text: "The hikers said [] lost.",
        tiles: ["their", "there", "they're"],
        right: 2,
        no: [
          "Their shows what belongs to them. Nothing does here.",
          "There is a place. The hikers were not a place.",
          null,
        ],
        why: "The hikers said they are lost. It works as two words.",
      },
      {
        do: "fill",
        say: "**Who's** always means who is.",
        text: "The student [] essay won first prize is only twelve.",
        tiles: ["who's", "whose"],
        right: 1,
        no: ["The student who is essay won first prize? No.", null],
        why: "The essay belongs to the student. Whose owns.",
      },
    ],
  },
  {
    id: "g8-match",
    title: "A pronoun matches its noun: one or many",
    steps: [
      {
        do: "tap",
        say: "A pronoun stands in for a **noun**.",
        ask: "Which word does **it** stand for? Tap it.",
        text: "The {telescope} is a hundred years old, but astronomers still use it.",
        no: "Put your word where it is. Does the sentence still say the same thing?",
        why: "Astronomers still use the telescope. One telescope, so it.",
      },
      {
        do: "fill",
        say: "**Each** means one at a time.",
        text: "Each of the robots has [] own battery.",
        tiles: ["their", "its"],
        right: 1,
        no: ["Look past the robots. The subject is each, and each is one.", null],
        why: "Each robot, its battery. One and one.",
      },
      {
        do: "fill",
        say: "A company, a team or a city is **one thing**.",
        text: "The company moved [] offices to the coast.",
        tiles: ["its", "their"],
        right: 0,
        no: [null, "Many people work there, but it is one company."],
        why: "One company, however many people are in it.",
      },
    ],
  },
  {
    id: "g8-noun",
    title: "Nouns match too: they are examples, not an example",
    steps: [
      {
        do: "fill",
        say: "Two things cannot be **one** thing.",
        text: "Basil and mint are both [] that grow well indoors.",
        tiles: ["a plant", "plants"],
        right: 1,
        no: ["Basil and mint are two. They cannot be a plant.", null],
        why: "Two herbs, so plants.",
      },
      {
        do: "tap",
        say: "Find the word that counts wrong.",
        text: "My brothers want to be {a pilot} when they grow up.",
        then: "fix",
        fix: "pilots",
        no: "There is more than one brother. Which words are about only one?",
        why: "Two brothers cannot be one pilot.",
      },
    ],
  },
  {
    id: "g8-who",
    title: "Who for people, which for things",
    steps: [
      {
        do: "sort",
        say: "A person is a **who**. A thing is a **which**.",
        bins: ["who", "which"],
        cards: [
          { text: "the nurse", bin: 0, no: "A nurse is a person." },
          { text: "the recipe", bin: 1, no: "A recipe is a thing." },
          { text: "a violin teacher", bin: 0, no: "The teacher is a person, even with a violin." },
          { text: "the stone bridge", bin: 1, no: "A bridge is a thing." },
        ],
        why: "Ask who or what it is about. The answer picks the word.",
      },
      {
        do: "fill",
        say: "Look at the noun right before the gap.",
        text: "The engineer [] designed the bridge grew up beside the river.",
        tiles: ["which", "who"],
        right: 1,
        no: ["The engineer is a person, so which does not work.", null],
        why: "The engineer is a person: the engineer who.",
      },
    ],
  },
];

export default parts;
