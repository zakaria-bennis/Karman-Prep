// The after-hours assistant's rules, prompt and fallbacks. Nothing here calls the API.
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { answerAfterHours, type AskAssistant } from "./claude";
import { karmanFacts } from "./facts";
import {
  CHAT_ASSISTANT_MODEL,
  FALLBACK_REPLY,
  buildSystemPrompt,
  buildUserPrompt,
  isAfterHours,
  type ChatAssistantInput,
} from "./model";
import { MARCH_PROGRAM, formatPrice } from "@/lib/marketing/offer";

describe("isAfterHours", () => {
  // Central is UTC-6 in November
  it("is after hours from 9 PM to 9 AM Central", () => {
    expect(isAfterHours(new Date("2026-11-17T03:00:00Z"))).toBe(true); // 9 PM
    expect(isAfterHours(new Date("2026-11-17T14:59:00Z"))).toBe(true); // 8:59 AM
    expect(isAfterHours(new Date("2026-11-17T15:00:00Z"))).toBe(false); // 9 AM
    expect(isAfterHours(new Date("2026-11-17T02:59:00Z"))).toBe(false); // 8:59 PM
  });
});

describe("the facts", () => {
  const facts = karmanFacts();
  it("leaves where the practice questions come from to a person", () => {
    expect(facts).not.toContain("team of writers");
    expect(facts).toMatch(/Where the practice questions come from.*hello@karmanprep\.com/);
  });

  it("carry the site's own numbers and published answers", () => {
    expect(facts).toContain(String(MARCH_PROGRAM.price));
    expect(facts).toContain(formatPrice(MARCH_PROGRAM.price));
    expect(facts).toMatch(/Q: .+\nA: .+/);
    expect(facts).toMatch(/started on any day\. A student can start at most 3 in any 7 days/);
    expect(facts).not.toMatch(/only on Saturday/);
  });
  it("name the next SATs, also one that no class of ours ends on", () => {
    // told only our classes' own dates, the assistant called May the next SAT (2026-12-28)
    const next = karmanFacts(new Date("2026-12-28T18:00:00Z")).split("The next SAT dates")[1];
    expect(next.slice(0, 90)).toMatch(/Mar 6, 2027[^]*May 1, 2027/);
  });
  it("speak of the AI tutor only while every student has it", () => {
    expect(facts).not.toContain("AI tutor");
    expect(karmanFacts(new Date(), true)).toMatch(/AI tutor.*30 questions a day.*3 a day on Free/);
  });
  it("name only the SAT dates still ahead, each with its year", () => {
    // the day before the May SAT, 23:30 Central: May is still ahead
    expect(karmanFacts(new Date("2027-05-01T04:30:00Z"))).toContain("Sat, May 1, 2027");
    // the SAT day itself, 00:30 Central: May is gone, June remains
    const day = karmanFacts(new Date("2027-05-01T05:30:00Z"));
    expect(day).not.toContain("May 1, 2027");
    expect(day).toContain("Sat, Jun 5, 2027");
    // after the last one the list has, none
    expect(karmanFacts(new Date("2040-07-01T18:00:00Z"))).toMatch(/for anyone:\n\[\]/);
  });
  it("hand over no cohort whose SAT has passed, and mark a closed registration closed", () => {
    const parse = (text: string) =>
      JSON.parse(text.split("Cohorts:\n")[1].split("\n\n")[0].split("\nThe next SAT")[0]) as {
        endsOnSat: string;
        registration: string;
      }[];
    // the January class does not run: it is never named, open or closed (founder, 2026-12-27)
    const dec = karmanFacts(new Date("2026-12-28T05:30:00Z"));
    expect(dec).not.toContain("January 4");
    expect(parse(dec).map((c) => c.endsOnSat)).not.toContain("Sat, Mar 6, 2027");
    // Feb 22, 23:30 Central: the class of March 1 is still open through its close day
    const open = parse(karmanFacts(new Date("2027-02-23T05:30:00Z")));
    expect(open[0]).toMatchObject({ endsOnSat: "Sat, May 1, 2027" });
    expect(open[0].registration).toMatch(/^open through February 22, 2027/);
    // Feb 23, 00:30 Central: its registration is closed, still named (its SAT is ahead)
    const after = parse(karmanFacts(new Date("2027-02-23T06:30:00Z")));
    expect(after[0]).toEqual(expect.objectContaining({ registration: "closed" }));
    expect(after[1].registration).toMatch(/^open through March 29, 2027/);
    // the May SAT day: that class is gone
    const satDay = karmanFacts(new Date("2027-05-01T05:30:00Z"));
    expect(parse(satDay)[0].endsOnSat).toBe("Sat, Jun 5, 2027");
    expect(satDay).not.toContain("2027-05-01");
    // the shared terms carry no one cohort's dates
    expect(karmanFacts()).not.toContain("enrollmentClosesLabel");
  });

  it("never call a practice test official", () => {
    expect(facts).toMatch(/not official College Board tests/);
  });
});

describe("the prompt", () => {
  const system = buildSystemPrompt("FACTS GO HERE");
  it("uses Claude Haiku and holds the rules that matter", () => {
    expect(CHAT_ASSISTANT_MODEL).toBe("claude-haiku-5-5");
    expect(system).toMatch(/automated, not a person and not the tutor/);
    expect(system).toMatch(/Never give a bare answer/);
    expect(system).toMatch(/Answer only from the FACTS/);
    expect(system).toMatch(/never offer a refund/);
    expect(system).toMatch(/988/);
    expect(system.endsWith("FACTS GO HERE")).toBe(true);
  });

  // who reads it may be in any time zone: the chat says the hour on their own clock (ChatThread.tsx)
  it("never says at what hour the tutor is back, nor names a time zone for it", () => {
    const hour = /\bat 9\b|9 AM and follow|in the morning/;
    expect(FALLBACK_REPLY).toMatch(/when they are back\.$/);
    expect(FALLBACK_REPLY).not.toMatch(/\d/);
    expect(system).not.toMatch(hour);
    expect(system).toMatch(/never say at what hour the tutor is back/);
    expect(karmanFacts()).not.toMatch(/Tutors answer chat from 9/);
  });

  it("teaches from a sent question's checked answer, and says so when there is none", () => {
    const sent = {
      studentFirstName: "Maya",
      tutorFirstName: "Jordan",
      thread: [{ from: "tutor", text: "How did the time trial feel?" }],
      message: "",
      question: {
        skill: "Percentages",
        section: "Math",
        prompt: "What is the final price?",
        choices: ["$38", "$40", "$42", "$45"],
      },
    } satisfies ChatAssistantInput;
    const open = buildUserPrompt(sent);
    expect(open).toContain("Tutor: How did the time trial feel?");
    expect(open).toContain("B. $40");
    expect(open).toContain("There is no checked answer");
    expect(open).toContain("sent the question with no words");
    const known = "On this skill: takes the percent of the wrong price";
    const brief = "Question:\nWhat is the final price?\n\nCorrect answer: B";
    const told = buildUserPrompt({ ...sent, known, question: { ...sent.question, brief } });
    expect(told).toContain("with its checked answer");
    expect(told).toContain("Correct answer: B");
    expect(told).toContain(known);
    expect(told).not.toContain("There is no checked answer");
  });
});

describe("answerAfterHours", () => {
  const input = { studentFirstName: null, tutorFirstName: null, thread: [], message: "hi" };
  it("returns the model's answer", async () => {
    const ask: AskAssistant = async () => ({ reply: "Hello.", needs_tutor: false, urgent: false });
    expect((await answerAfterHours(input, ask)).reply).toBe("Hello.");
  });
  it("hands off to the tutor when there is no answer or the call fails", async () => {
    const none: AskAssistant = async () => null;
    const broken: AskAssistant = async () => {
      throw new Error("down");
    };
    for (const ask of [none, broken]) {
      expect(await answerAfterHours(input, ask)).toEqual({
        reply: FALLBACK_REPLY,
        needs_tutor: true,
        urgent: false,
      });
    }
  });
});
