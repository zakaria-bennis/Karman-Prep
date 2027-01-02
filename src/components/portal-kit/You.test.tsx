// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs", () => ({ useUser: () => ({ user: null }), useClerk: () => ({}) }));
vi.mock("@/lib/account/you-actions", () => ({ actionYou: vi.fn(), actionSaveYourName: vi.fn() }));
vi.mock("@/lib/accountWindow", () => ({ openAccountWindow: vi.fn() }));

import { actionSaveYourName, actionYou } from "@/lib/account/you-actions";
import { CONTACT } from "@/lib/marketing/offer";
import { AskToDelete, NameFields, You } from "./You";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const leave = (label: string, value: string) => {
  const field = screen.getByLabelText(label);
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};

describe("a person's name in Settings", () => {
  it("saves the second field when it is left while the first is still saving", async () => {
    const answers: (() => void)[] = [];
    const save = vi.fn(
      (n: { first: string; last: string }) =>
        new Promise<{ ok: true; first: string; last: string }>((done) =>
          answers.push(() => done({ ok: true, ...n }))
        )
    );
    render(<NameFields first="Ana" last="Park" save={save} />);
    leave("First name", "Anna");
    leave("Last name", "Parker");
    expect(save).toHaveBeenCalledTimes(1);
    answers[0]();
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save).toHaveBeenLastCalledWith({ first: "Anna", last: "Parker" });
    answers[1]();
    expect(await screen.findByText("Name saved.")).toBeTruthy();
  });

  it("keeps what was typed when a save fails, and tries again", async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ ok: true, first: "Anna", last: "Park" });
    render(<NameFields first="Ana" last="Park" save={save} />);
    leave("First name", "Anna");
    const again = await screen.findByRole("button", { name: "Try again" });
    expect((screen.getByLabelText("First name") as HTMLInputElement).value).toBe("Anna");
    fireEvent.click(again);
    expect(await screen.findByText("Name saved.")).toBeTruthy();
  });

  it("asks for a first name instead of saving an empty one", () => {
    const save = vi.fn();
    render(<NameFields first="Ana" last="Park" save={save} />);
    leave("First name", "  ");
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByText("Type your first name.")).toBeTruthy();
  });
});

describe("You", () => {
  it("is for looking only while an admin views the account", async () => {
    vi.mocked(actionYou).mockResolvedValue({
      ok: true,
      you: { first: "Ana", last: "Park", email: "ana@example.com", readOnly: true },
    });
    render(<You />);
    const first = (await screen.findByDisplayValue("Ana")) as HTMLInputElement;
    expect(first.readOnly).toBe(true);
    leave("First name", "Zed");
    expect(actionSaveYourName).not.toHaveBeenCalled();
    expect((screen.getByRole("button", { name: "Manage" }) as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it("asks before opening the email, and can be taken back", async () => {
    vi.mocked(actionYou).mockResolvedValue({
      ok: true,
      you: { first: "Ana", last: "Park", email: "ana@example.com", readOnly: false },
    });
    render(<You />);
    await screen.findByDisplayValue("Ana");
    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));
    const href = screen.getByRole("link", { name: "Ask to delete" }).getAttribute("href") ?? "";
    expect(decodeURIComponent(href)).toContain("ana@example.com");
    fireEvent.click(screen.getByRole("button", { name: "Keep my account" }));
    expect(screen.queryByRole("link", { name: "Ask to delete" })).toBeNull();
  });
});

describe("Delete my account", () => {
  const open = () => {
    render(<AskToDelete email="ana@example.com" />);
    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));
  };
  const clipboard = (writeText: () => Promise<void>) =>
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });

  it("shows the address to write to, and keeps it there after the email app was asked for", () => {
    open();
    const ask = screen.getByRole("link", { name: "Ask to delete" });
    expect(ask.getAttribute("href")).toContain(`mailto:${CONTACT.support}`);
    ask.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(ask);
    expect(screen.getByText(CONTACT.support)).toBeTruthy();
  });

  it("copies the address, and says it when copying isn't allowed", async () => {
    const write = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("no"));
    clipboard(write);
    open();
    fireEvent.click(screen.getByRole("button", { name: "Copy the address" }));
    expect(await screen.findByText("Address copied.")).toBeTruthy();
    expect(write).toHaveBeenCalledWith(CONTACT.support);
    fireEvent.click(screen.getByRole("button", { name: "Copy the address" }));
    expect(await screen.findByText(/^Copy didn't work\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Keep my account" }));
    expect(screen.queryByText(CONTACT.support)).toBeNull();
  });
});

it("asking to delete takes the keyboard along, and Escape keeps the account", () => {
  render(<AskToDelete email="a@example.com" />);
  fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));
  const group = screen.getByRole("group", { name: "Delete my account" });
  expect(document.activeElement?.textContent).toContain("This can");
  expect(group.contains(document.activeElement)).toBe(true);
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  expect(screen.queryByRole("group")).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Delete my account" }));
});

it("a name that is too long is said, not cut without a word", () => {
  const save = vi.fn();
  render(<NameFields first="Ana" last="Park" save={save} />);
  const long = "é".repeat(61);
  leave("First name", long);
  expect(screen.getByText("Your first name is too long. Use up to 60 letters.")).toBeTruthy();
  expect((screen.getByLabelText("First name") as HTMLInputElement).value).toBe(long);
  expect(save).not.toHaveBeenCalled();
});
