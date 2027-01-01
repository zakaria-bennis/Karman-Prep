import { describe, expect, it } from "vitest";
import { figure, line, panel, quote, sheet } from "./look";

const mail = (title: string, body = "") => sheet({ title, peek: "", body });

describe("how an email holds together", () => {
  it("breaks a word longer than the screen, in every place a name or an address stands", () => {
    const long = "x".repeat(90);
    for (const html of [line(long), panel(long, "do"), quote(long, long), mail(long)])
      expect(html).toMatch(/overflow-wrap:anywhere;word-break:break-word[^<]*>x{90}/);
  });

  it("keeps the last two words together only when both are short", () => {
    expect(mail("Your class has moved")).toContain("class has\u00a0moved<");
    expect(mail("Practice for Wolfeschlegelsteinhausen Bergerdorff")).not.toContain("\u00a0Berg");
  });

  it("draws a code or a long amount smaller than a score, so it fits a phone", () => {
    expect(figure({ label: "Score", value: "1450" })).toContain("font-size:64px");
    expect(figure({ label: "Paid", value: "$1,990" })).toContain("font-size:40px");
  });

  it("makes an address in the words a link, without the full stop after it", () => {
    expect(line("Join at https://meet.example.com/a?b=1&c=2.")).toContain(
      'href="https://meet.example.com/a?b=1&amp;c=2" style="color:inherit">https://meet.example.com/a?b=1&amp;c=2</a>.</p>'
    );
    expect(quote("Ana", '"https://a.example/x"')).toContain('href="https://a.example/x"');
  });

  it("gives Outlook a table as wide as the email", () => {
    expect(mail("Hi")).toMatch(/\[if mso\]><table[^>]* width="560"/);
  });
});
