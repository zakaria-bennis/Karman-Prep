// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const find = vi.hoisted(() => vi.fn());
vi.mock("@/lib/marketing/school-names", () => ({ findSchools: find }));

import SchoolField from "./SchoolField";

const settled = vi.fn();
const box = () => screen.getByRole("combobox") as HTMLInputElement;
const type = (value: string) =>
  act(async () => void fireEvent.change(box(), { target: { value } }));

beforeEach(() => {
  settled.mockReset();
  find.mockResolvedValue([
    { name: "Lincoln High School", place: "Dallas, TX" },
    { name: "Lincoln Academy", place: "Newcastle, ME" },
  ]);
  render(<SchoolField id="s" name="school" onSettled={settled} />);
});

it("completes the name with the arrows and Enter, without sending the form", async () => {
  await type("linc");
  expect(screen.getAllByRole("option")).toHaveLength(2);
  fireEvent.keyDown(box(), { key: "ArrowDown" });
  fireEvent.keyDown(box(), { key: "ArrowDown" });
  expect(box().getAttribute("aria-activedescendant")).toBe("s-1");
  expect(fireEvent.keyDown(box(), { key: "Enter" })).toBe(false);
  expect(box().value).toBe("Lincoln Academy, Newcastle, ME");
  expect(settled).toHaveBeenLastCalledWith("Lincoln Academy, Newcastle, ME", false);
  expect(screen.queryByRole("option")).toBeNull();
});

it("completes it with a press", async () => {
  await type("linc");
  fireEvent.click(screen.getAllByRole("option")[0]);
  expect(box().value).toBe("Lincoln High School, Dallas, TX");
});

it("takes a school that is not on the list, and Escape puts the list away", async () => {
  await type("linc");
  fireEvent.keyDown(box(), { key: "Escape" });
  expect(screen.queryByRole("option")).toBeNull();
  find.mockResolvedValue([]);
  await type("My Own School");
  fireEvent.blur(box());
  expect(box().value).toBe("My Own School");
  expect(settled).toHaveBeenLastCalledWith("My Own School", true);
});
