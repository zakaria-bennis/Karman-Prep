// Questions settled a part at a time (founder, 2026-12-23): the parts of the goal, or of the text, each take
// a color, and the same color shows where a choice has that part. What does not match turns red.
import leaves from "../explanation-layouts/skills/rw-text-structure.json";
import seeds from "../explanation-layouts/skills/rw-notes-writing-for-a-goal.json";
import { bare, type Lesson } from "./types";

const NOTE_LINES = ["n0", "n1", "n2", "n3", "n4", "lent", "n5", "holds", "n6"];

/** Student notes: the goal decides, and the notes only check the choices that are left. */
export const NOTES: Lesson = {
  name: "Notes",
  sample: bare(seeds, { title: "Seed library", picked: "C" }),
  notes: true,
  passage: [
    [{ id: "n0", t: "While researching a topic, a student has taken the following notes:" }],
    [{ id: "n1", t: "A seed library lends seeds the way other libraries lend books." }],
    [
      {
        id: "n2",
        t: "Gardeners take seeds in spring, grow the plants, and bring back seeds saved from them in fall.",
      },
    ],
    [{ id: "n3", t: "The Alder Street Seed Library opened in 2019 in a former bank." }],
    [
      { id: "n4", t: "It lent " },
      { id: "lent", t: "1,240 packets of seeds in its first year" },
      { t: "." },
    ],
    [
      { id: "n5", t: "Its collection now holds " },
      { id: "holds", t: "about 3,000 packets" },
      { t: "." },
    ],
    [{ id: "n6", t: "Beans and tomatoes are borrowed most often." }],
  ],
  stem: [
    { t: "The student wants to specify, " },
    { id: "g1", t: "for an audience unfamiliar with seed libraries" },
    { t: ", " },
    { id: "g2", t: "how many packets the Alder Street Seed Library lent in its first year" },
    {
      t: ". Which choice most effectively uses relevant information from the notes to accomplish this goal?",
    },
  ],
  choices: {
    A: [
      {
        id: "a1",
        t: "The Alder Street Seed Library lends seeds, which gardeners grow and later replace with seeds they have saved",
      },
      { t: ", and it lent " },
      { id: "a2", t: "1,240 packets in its first year" },
      { t: "." },
    ],
    B: [
      {
        id: "b1",
        t: "Just as other libraries lend books, the Alder Street Seed Library lends seeds",
      },
      { t: ", and it lent " },
      { id: "b2", t: "a large number" },
      { t: " of packets in its first year." },
    ],
    C: [
      {
        id: "c1",
        t: "The Alder Street Seed Library, which opened in 2019 in a former bank",
      },
      { t: ", lent " },
      { id: "c2", t: "1,240 packets in its first year" },
      { t: "." },
    ],
    D: [
      { id: "d1", t: "A seed library lends seeds that gardeners grow and later replace" },
      { t: ", and the one on Alder Street lent " },
      { id: "d2", t: "about 3,000 packets in its first year" },
      { t: "." },
    ],
  },
  wrong: {
    B: {
      say: "Choice B {1:explains what a seed library does}, but “a large number” does not tell the reader how many packets the library lent. The goal asks the student to specify the number.",
      at: { tint: { g1: 1, g2: 2, b1: 1, b2: "no" }, gray: NOTE_LINES },
    },
    C: {
      say: "Choice C {2:gives the number of packets}, but never explains what a seed library is. The audience is unfamiliar with seed libraries, so the goal requires an explanation.",
      at: { tint: { g1: 1, g2: 2, c1: "no", c2: 2 }, gray: NOTE_LINES },
    },
    D: {
      say: "Choice D covers both parts of the goal, but the number contradicts the notes. The library lent 1,240 packets in the first year, and 3,000 is the number of packets in the collection now.",
      at: { tint: { g1: 1, g2: 2, d1: 1, d2: "no" }, good: ["lent"] },
    },
  },
  stops: [
    {
      lead: "Turn the goal into a checklist",
      say: "The goal has two parts. The answer must {1:explain what a seed library is}, because the audience is unfamiliar with seed libraries, and must {2:give the number of packets} lent in the first year. Leave the notes for later, because a choice can match the notes and still miss the goal.",
      tint: { g1: 1, g2: 2 },
      gray: NOTE_LINES,
    },
    {
      lead: "Check each choice for the explanation",
      say: "Choices A, B, and D {1:explain that a seed library lends seeds}. Choice C mentions packets but never says what the packets hold or what a seed library does, so choice C is out.",
      tint: { g1: 1, a1: 1, b1: 1, c1: "no", d1: 1 },
      gray: NOTE_LINES,
      out: ["C"],
    },
    {
      lead: "Check each choice for the number",
      say: "Choices A and D {2:give a number of packets}. Choice B says only “a large number,” which does not specify how many packets the library lent, so choice B is out.",
      tint: { g1: 1, g2: 2, a1: 1, a2: 2, b1: 1, b2: "no", d1: 1, d2: 2 },
      gray: NOTE_LINES,
      out: ["B", "C"],
    },
    {
      lead: "Use the notes to check the choices that are left",
      say: "Choices A and D both cover the whole goal, so check their facts. Choice D gives 3,000, which is the size of the collection now, not the number lent in the first year. Choice A matches the notes on both the lending and the 1,240 packets, so choice A is correct.",
      tint: { g1: 1, g2: 2, a1: 1, a2: 2, d1: 1, d2: "no" },
      good: ["n1", "lent"],
      gray: ["n0", "n3", "n6"],
      out: ["B", "C", "D"],
    },
  ],
  next: "Read the goal first and rule out every choice that misses part of the goal. Then use the notes only to check the facts in the choices that are left.",
};

/** Text structure: each part of a long choice against the part of the text in the same place. */
export const STRUCTURE: Lesson = {
  name: "Structure",
  sample: bare(leaves, { title: "Fallen leaves", picked: "D" }),
  passage: [
    [
      {
        id: "p1",
        t: "For years, gardeners in the town of Pell were told to rake up every fallen leaf, since a bare lawn was thought to be a healthy one.",
      },
      { t: " " },
      {
        id: "p2",
        t: "Ecologist Noor Haddad has seen what happens when the leaves are left alone. Beetles and moths spend the winter beneath them, and in spring, birds that feed on those insects return in larger numbers.",
      },
      { t: " " },
      {
        id: "p3",
        t: "Haddad does not suggest giving up the rake entirely. A thick, wet layer can smother grass, she notes, so she advises moving leaves off the lawn and under shrubs and trees.",
      },
    ],
  ],
  choices: {
    A: [
      { id: "a1", t: "It describes a researcher's findings" },
      { t: ", " },
      { id: "a2", t: "explains how she reached them" },
      { t: ", and then " },
      { id: "a3", t: "corrects a common practice" },
      { t: "." },
    ],
    B: [
      { id: "b1", t: "It presents a common practice" },
      { t: ", " },
      { id: "b2", t: "describes findings that call it into question" },
      { t: ", and then " },
      { id: "b3", t: "offers a middle course" },
      { t: "." },
    ],
    C: [
      { id: "c1", t: "It introduces two opposing views of a practice" },
      { t: " and then " },
      { id: "c2", t: "explains why neither of them is correct" },
      { t: "." },
    ],
    D: [
      { id: "d1", t: "It presents a common practice" },
      { t: ", " },
      { id: "d2", t: "describes findings that call it into question" },
      { t: ", and then " },
      { id: "d3", t: "urges readers to abandon it" },
      { t: "." },
    ],
  },
  wrong: {
    A: {
      say: "Choice A puts the findings first, but the text opens with {1:a common practice}. The text also never explains how Haddad reached the findings.",
      at: { tint: { p1: 1, a1: "no", a2: "no" } },
    },
    C: {
      say: "The first part of choice C could describe the old advice and Haddad's findings, but the second part is false. The text questions raking up every leaf and never says that Haddad's findings are incorrect.",
      at: { tint: { p1: 1, p2: 2, c2: "no" } },
    },
    D: {
      say: "The first two parts of choice D match the text, but the third part does not. Haddad “does not suggest giving up the rake entirely” and still wants leaves moved off the lawn.",
      at: { tint: { p1: 1, p2: 2, p3: 3, d1: 1, d2: 2, d3: "no" } },
    },
  },
  stops: [
    {
      lead: "Split the text into parts",
      say: "The text opens with {1:a common practice}, raking up every fallen leaf. The text then presents {2:findings} that insects and birds benefit from the leaves, and ends with {3:advice} to move the leaves off the lawn and under shrubs and trees.",
      tint: { p1: 1, p2: 2, p3: 3 },
    },
    {
      lead: "Match the first part",
      say: "The text opens with {1:a common practice}, so choices B and D match. Choice A opens with findings, but the findings come second in the text, so choice A is out.",
      tint: { p1: 1, a1: "no", b1: 1, d1: 1 },
      out: ["A"],
    },
    {
      lead: "Match the second part",
      say: "Haddad's {2:findings} show that insects and birds benefit from fallen leaves, so raking up every leaf may do harm. Choices B and D match. Choice C is out, because the text never says that two views are both incorrect.",
      tint: { p1: 1, p2: 2, b1: 1, b2: 2, c2: "no", d1: 1, d2: 2 },
      out: ["A", "C"],
    },
    {
      lead: "Match the third part",
      say: "Haddad still wants leaves moved off the lawn, so she does not urge readers to abandon raking, and choice D is out. Her {3:advice} is a middle course: clear the lawn, but keep the leaves under shrubs and trees. Choice B is correct.",
      tint: { p1: 1, p2: 2, p3: 3, b1: 1, b2: 2, b3: 3, d1: 1, d2: 2, d3: "no" },
      out: ["A", "C", "D"],
    },
  ],
  next: "Split each long choice into parts and check each part against the text, in order. One part that is false or out of order rules out the whole choice.",
};
