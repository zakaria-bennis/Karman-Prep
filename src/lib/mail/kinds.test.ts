// Every email says which of two kinds it is, and one that advertises never leaves without a postal address and a way
// to stop it.
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ address: "", sent: vi.fn(async (..._: unknown[]) => ({})) }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/marketing/offer", async (real) => ({
  ...(await real<object>()),
  get POSTAL_ADDRESS() {
    return t.address;
  },
}));
vi.mock("@/lib/integrations/resend/client", () => ({ FROM: "Karman", resend: {} }));
vi.mock("@/lib/integrations/resend/send-checked-email", () => ({ sendCheckedEmail: t.sent }));
vi.mock("@/lib/school/db", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  const since = "2027-01-01T00:00:00Z";
  const f = fakeSupabase(() => ({
    data: [
      { mail: "student/come-back", changed_at: since },
      { mail: "student/week", changed_at: since },
    ],
  }));
  return { untypedAdmin: () => f.client };
});

import { ABOUT, heldBack, isOffer, MIXED, OFFERS, withAddress } from "./kinds";
import { drawMail } from "./mail";
import { mailsOn } from "./post";
import { SAMPLES } from "./samples";
import { sendMail } from "./send";
import { SWITCHED } from "./switches";
import { TIMED_IDS } from "./timed";

const PO_BOX = "Karman Prep, PO Box 1, Austin, TX 78701";
const nameOf = (s: (typeof SAMPLES)[number]) => `${s.to}/${s.id}`;
const mail = (id: string) => SAMPLES.find((s) => nameOf(s) === id)!.mail;
const words = (id: string) => {
  const m = drawMail(mail(id));
  return `${m.subject} ${m.text}`;
};

beforeEach(() => {
  t.address = "";
  t.sent.mockClear();
  vi.stubEnv("RESEND_API_KEY", "re_test");
});

describe("the two kinds", () => {
  const all = [...SAMPLES.map(nameOf), ...TIMED_IDS];
  it("every email is in exactly one of the two lists (kinds.ts)", () => {
    expect(all.filter((id) => ABOUT.has(id) === isOffer(id))).toEqual([]);
    expect([...ABOUT, ...Object.keys(OFFERS)].filter((id) => !all.includes(id))).toEqual([]);
  });
  it("an email that advertises carries the mark that send.ts goes by, and can be stopped", () => {
    for (const s of SAMPLES) expect(!!s.mail.offer, nameOf(s)).toBe(isOffer(nameOf(s)));
    for (const id of Object.keys(OFFERS) as (keyof typeof OFFERS)[])
      expect(SWITCHED[id].stop, id).toBe(true);
  });
  it("the sentence that nudges is really in the email", () => {
    for (const [id, says] of Object.entries({ ...MIXED, ...OFFERS }))
      expect(words(id), id).toContain(says.split(/[.,:]/)[0]);
  });
  it("no email about something else offers a plan", () => {
    for (const s of SAMPLES)
      if (!isOffer(nameOf(s)) && !(nameOf(s) in MIXED))
        expect(words(nameOf(s)), nameOf(s)).not.toMatch(
          /upgrade|try pro|get pro|\bsale\b|% off|discount|start again|save one/i
        );
  });
});

describe("with no postal address", () => {
  it("one that advertises is off, whatever its switch says, and the others are on", async () => {
    expect([...(await mailsOn()).keys()]).toEqual(["student/week"]);
    expect(heldBack("student/come-back")).toBe("address");
    expect(heldBack("parent/seat-reserved")).toBeNull();
  });
  it("the last step refuses it too, and a receipt goes", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const stop = "https://karmanprep.com/stop";
    expect(await sendMail("a@example.com", mail("student/come-back"), { stop })).toBe(false);
    expect(t.sent).not.toHaveBeenCalled();
    expect(await sendMail("a@example.com", mail("parent/seat-reserved"))).toBe(true);
    expect(t.sent).toHaveBeenCalledOnce();
  });
  it("no email has an empty line for it", () => {
    expect(drawMail(mail("parent/seat-reserved")).text).not.toContain("PO Box");
  });
});

describe("with one", () => {
  beforeEach(() => void (t.address = PO_BOX));
  it("stands at the foot of every email, in both of its forms", () => {
    for (const s of SAMPLES) {
      const { html, text } = drawMail(s.mail);
      expect(html, nameOf(s)).toContain(PO_BOX);
      expect(text.trimEnd().endsWith(PO_BOX), nameOf(s)).toBe(true);
    }
  });
  it("stands under the ones that are plain text too", () => {
    expect(withAddress("Hello\n")).toBe(`Hello\n\n${PO_BOX}`);
    for (const file of [
      "src/lib/tutor-portal/status-mail.ts",
      "src/app/tutor/_portal/code-status-actions.ts",
      "src/lib/billing/alerts.ts",
    ])
      expect(readFileSync(file, "utf8"), file).toMatch(/text: .*withAddress\(/);
  });
  it("one that advertises goes out, but never without a way to stop it", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect([...(await mailsOn()).keys()]).toContain("student/come-back");
    expect(await sendMail("a@example.com", mail("student/come-back"))).toBe(false);
    const stop = "https://karmanprep.com/stop";
    expect(await sendMail("a@example.com", mail("student/come-back"), { stop })).toBe(true);
    expect(t.sent.mock.calls[0][1]).toMatchObject({
      headers: { "List-Unsubscribe": `<${stop}>` },
      html: expect.stringContaining(PO_BOX),
    });
  });
});
