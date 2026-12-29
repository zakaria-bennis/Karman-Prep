// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { holdFocus } from "./hold-focus";

afterEach(() => {
  document.body.innerHTML = "";
});

function page() {
  document.body.innerHTML = `
    <div id="portal"><button id="start">Start skill set</button></div>
    <div id="already" inert></div>
    <div id="quiz" tabindex="-1"><button>Submit</button></div>`;
  const get = (id: string) => document.getElementById(id)!;
  return { portal: get("portal"), already: get("already"), quiz: get("quiz"), start: get("start") };
}

describe("a quiz holds the keyboard", () => {
  it("puts the page behind it out of reach and takes focus", () => {
    const { portal, quiz, start } = page();
    start.focus();
    holdFocus(quiz);
    expect(portal.hasAttribute("inert")).toBe(true);
    expect(quiz.hasAttribute("inert")).toBe(false);
    expect(document.activeElement).toBe(quiz);
  });

  it("gives the page and the focus back when the quiz closes", () => {
    const { portal, already, quiz, start } = page();
    start.focus();
    const release = holdFocus(quiz);
    release();
    expect(portal.hasAttribute("inert")).toBe(false);
    expect(already.hasAttribute("inert")).toBe(true);
    expect(document.activeElement).toBe(start);
  });

  it("leaves the focus on a start card's button that already has it", () => {
    const { quiz } = page();
    const go = quiz.querySelector("button")!;
    go.focus();
    holdFocus(quiz);
    expect(document.activeElement).toBe(go);
  });

  it("leaves alone what opens after the quiz", () => {
    const { quiz } = page();
    holdFocus(quiz);
    const later = document.body.appendChild(document.createElement("div"));
    expect(later.hasAttribute("inert")).toBe(false);
  });

  it("does nothing without a quiz on the page", () => {
    const { portal } = page();
    holdFocus(null)();
    expect(portal.hasAttribute("inert")).toBe(false);
  });
});
