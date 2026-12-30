// A message from the Contact page: "sent" is only ever said when the email provider took it, and nothing goes to
// the visitor's own address. Which subject a message is sorted into is tested in lib/contact/sort.test.ts.
import { beforeEach, describe, expect, it, vi } from "vitest";

const mail = vi.hoisted(() => ({ send: vi.fn() }));
const gate = vi.hoisted(() => ({ open: true }));
const ai = vi.hoisted(() => ({ ask: vi.fn<(ask: unknown) => Promise<unknown>>() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/ai/ask-json", () => ({ askJson: ai.ask }));
vi.mock("@/lib/integrations/resend/client", () => ({
  FROM: "hello@karmanprep.com",
  resend: { emails: { send: mail.send } },
}));
vi.mock("@/lib/security/rate-limit", () => ({
  actionIp: async () => "1.2.3.4",
  withinLimit: async () => gate.open,
}));

const day = vi.hoisted(() => ({ connection: true, sorted: true }));
vi.mock("@/lib/security/day-limit", () => ({
  connectionRoomToday: async () => day.connection,
  roomToday: async () => day.sorted,
}));

import { sendContact } from "./actions";

const input = (over: Record<string, string> = {}) => ({
  id: "0b8f7c1e-aaaa-bbbb",
  name: "Dana O\u2019Neil",
  email: " Dana@Example.com ",
  message: "Is there a seat left?\r\nThank you!",
  company: "",
  ...over,
});

beforeEach(() => {
  mail.send.mockReset().mockResolvedValue({ data: { id: "m1" }, error: null });
  ai.ask.mockReset().mockResolvedValue({ subject: "anything" });
  gate.open = true;
  day.connection = day.sorted = true;
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("DEV_MAIL_LOG", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("sendContact", () => {
  it("emails the message to its address alone, with the visitor as the reply address", async () => {
    expect(await sendContact(input())).toEqual({ ok: true });
    expect(mail.send).toHaveBeenCalledTimes(1);
    expect(mail.send.mock.calls[0][0]).toEqual({
      from: "hello@karmanprep.com",
      to: "hello@karmanprep.com",
      replyTo: "dana@example.com",
      subject: "Anything: message from Dana O'Neil",
      text: "Dana O'Neil (dana@example.com) wrote on the Contact page:\n\nIs there a seat left?\nThank you!\n",
    });
  });

  it.each([
    ["account", "support@karmanprep.com", "Account"],
    ["payments", "billing@karmanprep.com", "Payments"],
    ["guarantee", "guarantee@karmanprep.com", "Guarantee"],
  ])("sends a message about %s to %s, and says so in its subject", async (subject, to, label) => {
    ai.ask.mockResolvedValue({ subject });
    expect(await sendContact(input())).toEqual({ ok: true });
    expect(mail.send.mock.calls[0][0]).toMatchObject({
      to,
      subject: `${label}: message from Dana O'Neil`,
    });
  });

  it("still sends, to the general address, when the AI has no answer or breaks", async () => {
    ai.ask.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("down"));
    expect(await sendContact(input())).toEqual({ ok: true });
    expect(await sendContact(input())).toEqual({ ok: true });
    for (const [email] of mail.send.mock.calls) expect(email.to).toBe("hello@karmanprep.com");
  });

  it("tells the AI nothing of who wrote, and asks it nothing about a message it will not send", async () => {
    await sendContact(input());
    expect(JSON.stringify(ai.ask.mock.calls[0][0])).not.toMatch(/dana|neil/i);
    ai.ask.mockClear();
    await sendContact(input({ company: "spam inc" }));
    await sendContact(input({ message: " " }));
    gate.open = false;
    await sendContact(input());
    expect(ai.ask).not.toHaveBeenCalled();
  });

  it("sends a message once when a second try is sorted differently", async () => {
    // as Resend keeps a key: the same email gets its first answer back, a different one is refused
    const kept = new Map<string, string>();
    let arrived = 0;
    mail.send.mockImplementation(async (email: unknown, { idempotencyKey: key }) => {
      const body = JSON.stringify(email);
      if (kept.has(key) && kept.get(key) !== body)
        return { data: null, error: { name: "invalid_idempotent_request", message: "" } };
      if (!kept.has(key)) arrived++;
      kept.set(key, body);
      return { data: { id: "m1" }, error: null };
    });
    for (const subject of ["guarantee", "payments", "anything"]) {
      ai.ask.mockResolvedValueOnce({ subject });
      expect(await sendContact(input())).toEqual({ ok: true });
    }
    expect(arrived).toBe(1);
  });

  it("does not say sent while the first try is still on its way", async () => {
    mail.send
      .mockResolvedValueOnce({ data: null, error: { name: "invalid_idempotent_request" } })
      .mockResolvedValue({ data: null, error: { name: "concurrent_idempotent_requests" } });
    expect(await sendContact(input())).toEqual({ ok: false, error: "server" });
    expect(mail.send).toHaveBeenCalledTimes(2);
  });

  it("gives a second try of one message the same key, and a changed one its own", async () => {
    await sendContact(input());
    await sendContact(input());
    await sendContact(input({ email: "dana@example.org" }));
    const keys = mail.send.mock.calls.map((c) => c[1].idempotencyKey);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it("names what is wrong, answer by answer, and sends nothing", async () => {
    expect(await sendContact(input({ name: "123", email: "dana@", message: "  " }))).toEqual({
      ok: false,
      fields: { name: "error name", email: "error email", message: "error message" },
    });
    expect(await sendContact(input({ message: "a".repeat(4001) }))).toEqual({
      ok: false,
      fields: { message: "error long" },
    });
    expect(mail.send).not.toHaveBeenCalled();
  });

  it("keeps a name to one line, so it cannot add to the email's headers", async () => {
    await sendContact(input({ name: "Dana\r\nBcc x" }));
    expect(mail.send.mock.calls[0][0].subject).toBe("Anything: message from Dana Bcc x");
  });

  it("answers a filled bot trap like a person, and sends nothing", async () => {
    expect(await sendContact(input({ company: "spam inc" }))).toEqual({ ok: true });
    expect(mail.send).not.toHaveBeenCalled();
  });

  it("refuses a flood, and anything not in the form's shape", async () => {
    expect(await sendContact({ name: "x" })).toEqual({ ok: false, error: "server" });
    gate.open = false;
    expect(await sendContact(input())).toEqual({ ok: false, error: "many" });
    expect(mail.send).not.toHaveBeenCalled();
  });

  it("asks a connection to wait once it has sent its messages for the day", async () => {
    day.connection = false;
    expect(await sendContact(input())).toEqual({ ok: false, error: "many" });
    expect(mail.send).not.toHaveBeenCalled();
  });

  it("still sends a message once the day's sorting is used up, to the general address", async () => {
    day.sorted = false;
    ai.ask.mockResolvedValue({ subject: "payments" });
    expect(await sendContact(input())).toEqual({ ok: true });
    expect(ai.ask).not.toHaveBeenCalled();
    expect(mail.send.mock.calls[0][0]).toMatchObject({ to: "hello@karmanprep.com" });
  });

  it("never says sent when the email was refused, threw, or is switched off", async () => {
    mail.send.mockResolvedValue({ data: null, error: { name: "down", message: "down" } });
    expect(await sendContact(input())).toEqual({ ok: false, error: "server" });
    mail.send.mockRejectedValue(new Error("network"));
    expect(await sendContact(input())).toEqual({ ok: false, error: "server" });
    vi.stubEnv("RESEND_API_KEY", "");
    expect(await sendContact(input())).toEqual({ ok: false, error: "server" });
  });
});
