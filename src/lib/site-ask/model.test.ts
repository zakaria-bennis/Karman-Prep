import { describe, expect, it } from "vitest";
import { CONTACT } from "@/lib/marketing/offer";
import { askBody, buildMessages, buildSiteAskPrompt, MAX_HISTORY, plainReply } from "./model";

describe("the home page's question bar", () => {
  it("accepts a question and keeps the conversation short", () => {
    expect(askBody.safeParse({ question: "  What does it cost?  " }).success).toBe(true);
    expect(askBody.safeParse({ question: "" }).success).toBe(false);
    expect(askBody.safeParse({ question: "x".repeat(501) }).success).toBe(false);
    const long = Array.from({ length: MAX_HISTORY + 1 }, () => ({ from: "visitor", text: "hi" }));
    expect(askBody.safeParse({ question: "q", history: long }).success).toBe(false);
  });

  it("always starts the conversation with the visitor and ends with the new question", () => {
    const body = askBody.parse({
      question: "And the deposit?",
      history: [
        { from: "karman", text: "Hello" },
        { from: "visitor", text: "What does the cohort cost?" },
        { from: "karman", text: "It costs this much." },
      ],
    });
    const msgs = buildMessages(body);
    expect(msgs[0]).toEqual({ role: "user", content: "What does the cohort cost?" });
    expect(msgs.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(msgs.at(-1)?.content).toBe("And the deposit?");
  });

  it("tells the model to answer only from the facts and names the real email", () => {
    const prompt = buildSiteAskPrompt("FACT ONE");
    expect(prompt).toContain("FACT ONE");
    expect(prompt).toContain(CONTACT.general);
    expect(prompt).toContain("automated");
  });

  it("strips markdown a model slips into a text bubble", () => {
    expect(plainReply("**Yes.**\n- one\n# Two")).toBe("Yes.\none\nTwo");
  });
});
