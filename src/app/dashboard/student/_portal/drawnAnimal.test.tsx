// @vitest-environment jsdom
// An animal is not in the portal's first download (DressedAnimal.tsx). Until its file is here it can wait; from then on it
// is drawn at once, never a moment late; and what the server draws is what the browser takes over.
import { readFileSync } from "node:fs";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { Dressed } from "./accessories";

vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));
afterEach(cleanup);
const owl = <Dressed face="owl" outfit={{}} size={120} />;

it("the fox needs no animal, and an animal comes once its file is here", async () => {
  const fox = render(<Dressed face="fox" outfit={{}} size={120} />);
  expect(fox.container.querySelector("svg")).toBeTruthy();
  const first = render(owl);
  await waitFor(() => expect(first.container.querySelector("[data-animal]")).toBeTruthy());
});

it("from then on it is drawn at once, and stays the same one", async () => {
  await import("./DressedAnimal");
  const { container, rerender } = render(owl);
  const drawn = container.querySelector("[data-animal]");
  expect(drawn).toBeTruthy();
  await act(async () => rerender(<Dressed face="owl" outfit={{ head: "0" }} size={120} />));
  expect(container.querySelector("[data-animal]")).toBe(drawn);
});

it("what the server drew is kept when the browser takes the page over", async () => {
  await import("./DressedAnimal");
  const page = document.createElement("div");
  page.innerHTML = renderToString(owl);
  const drawn = page.querySelector("[data-animal]");
  expect(drawn).toBeTruthy();
  const wrong = vi.fn();
  await act(async () => {
    hydrateRoot(page, owl, { onRecoverableError: wrong });
  });
  expect(wrong).not.toHaveBeenCalled();
  expect(page.querySelector("[data-animal]")).toBe(drawn);
});

it("nothing in the portal's first download imports the animals themselves", () => {
  for (const file of [
    "accessories.tsx",
    "accessoryList.ts",
    "HomeworkBuddy.tsx",
    "HomeworkBits.tsx",
  ])
    expect(readFileSync(`src/app/dashboard/student/_portal/${file}`, "utf8")).not.toMatch(
      /animals\/animals"|DressedAnimal"|import \{[^}]*Face\b[^}]*\} from "\.\/characters"/
    );
});
