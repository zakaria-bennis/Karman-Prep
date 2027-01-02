// @vitest-environment jsdom
// The admin's sheet and its rows, used without a mouse (the schools and admin sweep, 2027-01-01).
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import { Sheet, useAction } from "./client";
import { OpenList, OpenRow } from "./opens";

function Page({ save }: { save: () => Promise<{ ok: false; error: string }> }) {
  const [open, setOpen] = useState(false);
  const { run, pending } = useAction();
  return (
    <div data-admin-root="">
      <div data-testid="behind">
        <button onClick={() => setOpen(true)}>New school</button>
      </div>
      <Sheet open={open} close={() => setOpen(false)} title="New school">
        <button disabled={pending} onClick={() => run(save)}>
          Make it
        </button>
      </Sheet>
    </div>
  );
}

it("holds the keyboard while it is open and gives it back", async () => {
  render(<Page save={async () => ({ ok: false, error: "No name" })} />);
  const opener = screen.getByRole("button", { name: "New school" });
  opener.focus();
  fireEvent.click(opener);
  const sheet = screen.getByRole("dialog", { name: "New school" });
  expect(document.activeElement).toBe(sheet);
  expect(screen.getByTestId("behind").hasAttribute("inert")).toBe(true);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.getByTestId("behind").hasAttribute("inert")).toBe(false);
  expect(document.activeElement).toBe(opener);
});

it("leaves the keyboard on the button that was pressed", async () => {
  let answer = (_: { ok: false; error: string }) => {};
  render(<Page save={() => new Promise((done) => (answer = done))} />);
  fireEvent.click(screen.getByRole("button", { name: "New school" }));
  const make = screen.getByRole<HTMLButtonElement>("button", { name: "Make it" });
  make.focus();
  fireEvent.click(make);
  await waitFor(() => expect(make.disabled).toBe(true));
  make.blur(); // what a browser does to a button that is switched off
  answer({ ok: false, error: "No name" });
  await waitFor(() => expect(document.activeElement).toBe(make));
});

it("keeps what was typed in a row while another row is open", () => {
  render(
    <OpenList label="Needs you">
      {["Rosa", "Sam"].map((who) => (
        <OpenRow key={who} id={who} title={who}>
          <textarea aria-label={`Reply to ${who}`} />
        </OpenRow>
      ))}
    </OpenList>
  );
  const row = (who: string) => screen.getByRole("button", { name: who });
  fireEvent.click(row("Rosa"));
  fireEvent.change(screen.getByLabelText("Reply to Rosa"), { target: { value: "Half a rep" } });
  fireEvent.click(row("Sam"));
  expect(screen.getByLabelText("Reply to Rosa").closest<HTMLElement>("[id]")!.style.display).toBe(
    "none"
  );
  fireEvent.click(row("Rosa"));
  expect(screen.getByLabelText<HTMLTextAreaElement>("Reply to Rosa").value).toBe("Half a rep");
});
