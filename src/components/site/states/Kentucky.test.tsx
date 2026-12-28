// @vitest-environment jsdom
// Kentucky's page stands the visitor's SAT and ACT on one ruler, says which the state counts, adds the grades,
// and hands the next notch to the plan-finder.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { takeOver } from "@/lib/onboarding/from-page";
import Kentucky from "./Kentucky";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(cleanup);

const slide = (id: string, value: string) =>
  fireEvent.change(document.getElementById(id)!, { target: { value } });
const ruler = () => screen.getByRole("list", { name: "Your SAT on Kentucky's ruler" });
const marked = (name: string) =>
  [...ruler().children].filter((li) => li.hasAttribute(name)).map((li) => li.textContent);

it("stands a 1000 on the notch for ACT 19, and names the next one", () => {
  render(<Kentucky />);
  slide("ky-sat", "1000");
  expect(ruler().children).toHaveLength(15);
  expect(marked("data-sat")).toEqual(["990 to 102019$179Your SAT"]);
  expect(marked("data-counts")).toEqual(["990 to 102019$179Your SAT"]);
  expect(marked("data-act")).toEqual([]);
  expect(document.querySelector(".ky-verdict")).toHaveTextContent(
    "KEES counts your SAT. 1000 stands at ACT 19: $179 for each year of college."
  );
  expect(document.querySelector(".ky-says")).toHaveTextContent(
    "30 more SAT points reach 1030, which stands at ACT 20: $214, $35 more a year."
  );
});

it("with an ACT that stands higher, lights the ACT's notch and leaves the SAT on its own", () => {
  render(<Kentucky />);
  slide("ky-sat", "1000");
  slide("ky-act", "24");
  expect(marked("data-sat")).toEqual(["990 to 102019$179Your SAT"]);
  expect(marked("data-counts")).toEqual(["1160 to 119024$357Your ACT"]);
  expect(document.querySelector(".ky-verdict")).toHaveTextContent("KEES counts your ACT 24: $357");
  expect(document.querySelector(".ky-says")).toHaveTextContent("200 more SAT points reach 1200");
});

it("under 830 the SAT stands below the ruler, and at the top it says so", () => {
  render(<Kentucky />);
  slide("ky-sat", "800");
  expect(marked("data-sat")).toEqual(["Under 830\u2013$0Your SAT"]);
  expect(marked("data-counts")).toEqual([]);
  slide("ky-sat", "1450");
  expect(marked("data-counts")).toEqual(["1300 and up28+$500Your SAT"]);
  expect(document.querySelector(".ky-says")).toHaveTextContent(
    "That is the top of the KEES bonus."
  );
});

it("says what the state's table prints beside 1080, and only there", () => {
  render(<Kentucky />);
  slide("ky-sat", "1080");
  expect(document.querySelector(".ky-odd")).toHaveTextContent("prints 22 beside 1080");
  expect(marked("data-counts")).toEqual(["1060 to 109021$250Your SAT"]);
  slide("ky-sat", "1090");
  expect(document.querySelector(".ky-odd")).toBeNull();
});

it("the account adds the grades to the score, and follows both", () => {
  render(<Kentucky />);
  slide("ky-sat-2", "1240");
  expect(document.getElementById("ky-sat")).toHaveValue("1240");
  const sum = () => [...document.querySelectorAll(".ky-sum dd")].map((dd) => dd.textContent);
  expect(sum()).toEqual(["$1,500", "+ $428", "$1,928", "$7,712"]);
  fireEvent.click(screen.getByRole("radio", { name: "4.0" }));
  expect(sum()).toEqual(["$2,000", "+ $428", "$2,428", "$9,712"]);
  slide("ky-act", "30");
  expect(sum()).toEqual(["$2,000", "+ $500", "$2,500", "$10,000"]);
});

it("the universities say how far the score is from each of theirs", () => {
  render(<Kentucky />);
  slide("ky-sat", "1300");
  const rows = [...screen.getByRole("list", { name: "Past the top of the ruler" }).children].map(
    (li) => [li.querySelector("b")!.textContent, li.querySelector("em")!.textContent]
  );
  expect(rows).toEqual([
    ["1230", "Your score is there"],
    ["1300", "Your score is there"],
    ["1310", "10 points to go"],
    ["1360", "60 points to go"],
  ]);
});

it("the next notch goes to the plan-finder as the goal", () => {
  render(<Kentucky />);
  slide("ky-sat", "1000");
  const plan = screen.getAllByRole("link", { name: "Get a study plan for 1030" })[0];
  plan.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(plan);
  expect(takeOver()).toEqual({ score: "1000", goal: "1030" });
});

it("every slider and choice on the page has its own name to answer to", () => {
  render(<Kentucky />);
  const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
  expect(new Set(ids).size).toBe(ids.length);
});
