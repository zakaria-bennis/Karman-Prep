// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ROUTES } from "@/components/site/routes";
import { CONTACT, GUARANTEE } from "@/lib/marketing/offer";
import { section } from "@/lib/marketing/site-copy";

const server = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("@/app/(site)/contact/actions", () => ({ sendContact: server.send }));

import { POSTED } from "./ContactRoom";
import ContactSections from "./ContactSections";

const words = section(131);
const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const fillAll = () => {
  fill("Name", "Dana O'Neil");
  fill("Email", "dana@example.com");
  fill("Message", "Is there a seat left?");
};
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  window.sessionStorage.clear();
  server.send.mockReset().mockResolvedValue({ ok: true });
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
});

describe("the Contact page", () => {
  it("shows every way to reach us, and says Karman answers automatically", () => {
    render(<ContactSections />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(words.headline);
    // the button in the conversation, and the phone at the top of a real phone's screen
    const calls = screen.getAllByRole("link", { name: words["call title"] });
    expect(calls.map((a) => a.getAttribute("href"))).toEqual([ROUTES.call, ROUTES.call]);
    expect(screen.getByRole("link", { name: words.back }).getAttribute("href")).toBe(ROUTES.home);
    for (const a of [CONTACT.general, CONTACT.support, CONTACT.billing, GUARANTEE.claimEmail])
      expect(screen.getByText(a).closest("a")?.getAttribute("href")).toBe(`mailto:${a}`);
    expect(screen.getByText(words.automatic)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/undefined|[{}]/);
  });

  it("asks for one missing answer at a time, in its place", () => {
    render(<ContactSections />);
    press("Send");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(document.activeElement).toBe(screen.getByLabelText("Name"));
    fill("Name", "Dana");
    expect(screen.queryByRole("alert")).toBeNull();
    press("Send");
    expect(document.activeElement).toBe(screen.getByLabelText("Email"));
    expect(server.send).not.toHaveBeenCalled();
  });

  it("says Sent only once the server has it, then thanks them by name", async () => {
    let answer: (r: { ok: true }) => void = () => {};
    server.send.mockReturnValue(new Promise<{ ok: true }>((done) => (answer = done)));
    render(<ContactSections />);
    fillAll();
    press("Send");
    expect(screen.getByText("Sending")).toBeTruthy();
    expect(screen.queryByText("Sent")).toBeNull();
    answer({ ok: true });
    await screen.findByText("Sent");
    expect(screen.getByText(/Thanks, Dana\..*dana@example\.com/)).toBeTruthy();
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("");
  });

  it("keeps a message that failed, and tries the same one again", async () => {
    server.send.mockRejectedValueOnce(new Error("down"));
    render(<ContactSections />);
    fillAll();
    press("Send");
    await screen.findByText("Not sent");
    expect(screen.getByText(words["error server"])).toBeTruthy();
    expect(screen.getByText("Is there a seat left?")).toBeTruthy();
    press("Try again");
    expect(document.activeElement?.textContent).toContain("Is there a seat left?");
    await screen.findByText("Sent");
    const [first, second] = server.send.mock.calls;
    expect(second[0]).toEqual(first[0]);
  });

  it("says so when offline, without asking the server", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<ContactSections />);
    fillAll();
    press("Send");
    await screen.findByText(words["error offline"]);
    expect(server.send).not.toHaveBeenCalled();
  });

  it("puts the words back in the field when the server wants something changed", async () => {
    server.send.mockResolvedValue({ ok: false, fields: { email: "error email" } });
    render(<ContactSections />);
    fillAll();
    press("Send");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Email")));
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe(
      "Is there a seat left?"
    );
  });

  it("stands in a room that is only a picture: nothing in it is read out or reached with Tab", () => {
    const { container } = render(<ContactSections />);
    const room = container.querySelector(".ct-room");
    expect(room?.getAttribute("aria-hidden")).toBe("true");
    expect(room?.querySelector("a, button, input, [tabindex]")).toBeNull();
    // one stage for each shape of screen, each with one letter kept back for a message that is sent
    expect(room?.querySelectorAll(".ct-stage")).toHaveLength(3);
    expect(room?.querySelectorAll(".ct-letter[data-new]")).toHaveLength(3);
  });

  it("pegs a new letter to the cord only for a message the server has", async () => {
    const posted = vi.fn();
    document.addEventListener(POSTED, posted);
    server.send.mockResolvedValueOnce({ ok: false, error: "server" });
    render(<ContactSections />);
    fillAll();
    press("Send");
    await screen.findByText("Not sent");
    expect(posted).not.toHaveBeenCalled();
    press("Try again");
    await screen.findByText("Sent");
    expect(posted).toHaveBeenCalledTimes(1);
    document.removeEventListener(POSTED, posted);
  });
});
