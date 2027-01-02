import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { drawMail } from "./mail";
import { SAMPLES } from "./samples";
import { nudge } from "./student";

describe("every email", () => {
  it("has its own name for each reader", () => {
    const ids = SAMPLES.map((s) => `${s.to}/${s.id}`);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(SAMPLES.map((s) => [`${s.to}/${s.id}`, s] as const))(
    "%s keeps the house rules",
    (_, s) => {
      const { subject, html, text } = drawMail(s.mail);
      // an inbox on a phone cuts a subject near 60 letters
      expect(subject.length).toBeLessThanOrEqual(64);
      expect(s.mail.peek.length).toBeGreaterThan(0);
      expect(s.mail.peek).not.toBe(subject);
      for (const words of [subject, text]) {
        expect(words).not.toMatch(/[—–!]/);
        expect(words).not.toMatch(/undefined|null|NaN|\$\{/);
        expect(words).not.toMatch(/\bpromise|official practice|cancelled\b/i);
      }
      expect(html).not.toMatch(/undefined|NaN/);
      // one thing to press, never two
      expect(
        s.mail.body.filter((p) => p && typeof p === "object" && "button" in p).length
      ).toBeLessThanOrEqual(1);
      // Gmail cuts an email off past 102 KB
      expect(html.length).toBeLessThan(60_000);
      expect(existsSync(`public/mail/${s.mail.picture}.jpg`)).toBe(true);
    }
  );

  it("escapes what people type", () => {
    const { html, text } = drawMail(
      nudge({
        first: "M",
        teacher: "<b>T</b>",
        school: "S",
        about: "<script>1</script>",
        url: "https://a.b/?x=1&y=2",
      })
    );
    expect(html).not.toContain("<script>1");
    expect(html).not.toContain("<b>T");
    expect(text).toContain("https://a.b/?x=1&y=2");
  });

  it("offers a way out only when there is one", () => {
    const [one] = SAMPLES;
    expect(drawMail(one.mail).html).not.toContain("Stop these emails");
    expect(drawMail(one.mail, { stop: "https://a.b/stop" }).text).toContain("https://a.b/stop");
  });
});

it("writes a student with no name in small letters inside a sentence, and with a capital at its start", () => {
  const { text, subject } = drawMail({
    subject: "Your student is connected",
    peek: "P",
    title: "You and Your student are connected",
    body: ["Your student said yes. Now Your student can start, and Your students' tutor sees it."],
  });
  expect(subject).toBe("Your student is connected");
  expect(text).toContain("You and your student are connected");
  expect(text).toContain("Your student said yes. Now your student can start");
});
