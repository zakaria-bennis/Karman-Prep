// @vitest-environment jsdom
// The For tutors page's picture: what is picked before the session is what the session goes over and
// what the parents are told, and its sample questions have the answers they say.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { list, section } from "@/lib/marketing/site-copy";
import TutorSession, { parentNote } from "./TutorSession";
import { SESSION } from "./tutor-session";

const w = section(142);
const words = {
  label: w.label,
  tabs: list(w.tabs),
  teach: w.teach,
  teachNote: w["teach note"],
  missed: w.missed,
  show: w.show,
  next: w.next,
  picked: w.picked,
  noteTitle: w["note title"],
  noteFoot: w["note foot"],
  sample: w.sample,
};

let box: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
  act(() => root.render(<TutorSession w={words} />));
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
});
const button = (name: string) =>
  [...box.querySelectorAll("button")].find((b) => b.textContent?.includes(name))!;
const press = (name: string) => act(() => button(name).click());
const open = () => box.querySelector("[role=tabpanel][data-on]")!;

describe("one session, before, during and after", () => {
  it("has every word it shows", () => {
    for (const [name, word] of Object.entries(words)) expect(word.length, name).toBeGreaterThan(0);
    expect(words.tabs).toHaveLength(3);
  });

  it("uses the portal's own skill names, and never the right answer as the one picked", () => {
    const names = new Set<string>(SKILLS72.map((k) => k.name));
    for (const s of SESSION) {
      expect(names.has(s.skill), s.skill).toBe(true);
      expect(s.choices).toHaveLength(4);
      expect(s.picked).not.toBe(s.right);
      expect(s.missed).toBeLessThan(s.of);
    }
  });

  it("goes over what was picked, and tells the parents the same", () => {
    press(SESSION[0].skill); // taken out: only the second skill is left
    press("During");
    expect(open().textContent).toContain(SESSION[1].question);
    press(words.show);
    expect(open().textContent).toContain("Sam picked A.");
    press("After");
    expect(open().textContent).toContain(`Sam worked on ${SESSION[1].skill},`);
    expect(open().textContent).not.toContain(`worked on ${SESSION[0].skill}`);
  });

  it("always keeps one skill picked", () => {
    press(SESSION[0].skill);
    press(SESSION[1].skill);
    expect(box.querySelectorAll("[aria-pressed=true]")).toHaveLength(1);
  });

  it("writes the note without a date or a name to sign", () => {
    const note = parentNote([0, 2]);
    expect(note.map(([h]) => h)).toEqual(["Session Summary", "Next Steps"]);
    expect(note.every(([, p]) => p.length > 0)).toBe(true);
    expect(JSON.stringify(note)).not.toMatch(/December|Best regards/);
  });
});
