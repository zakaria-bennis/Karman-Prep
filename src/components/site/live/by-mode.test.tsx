// @vitest-environment jsdom
// The day and night pictures at the light and dark button: both are in the page and wait for their place on screen,
// the other one is fetched as the button is reached, and a late one shows its twin meanwhile.
import { fireEvent, render } from "@testing-library/react";
import { expect, it } from "vitest";
import ByMode from "../ByMode";
import { holdPictures, warmPictures } from "./by-mode";

const page = () => {
  const { container } = render(
    <div id="ks" data-mode="light">
      <ByMode src="/a" alt="A made-up screen" />
    </div>
  );
  const ks = container.querySelector<HTMLElement>("#ks")!;
  const [day, night] = [...ks.querySelectorAll("img")];
  const load = (img: HTMLImageElement, there: boolean) => {
    Object.defineProperty(img, "complete", { value: there, configurable: true });
    Object.defineProperty(img, "naturalWidth", { value: there ? 9 : 0, configurable: true });
    Object.defineProperty(img, "currentSrc", { value: img.src, configurable: true });
  };
  load(day, true);
  load(night, false);
  return { ks, day, night, load };
};

it("draws a day and a night picture, and neither is fetched before its place is on screen", () => {
  const { day, night } = page();
  expect([day.getAttribute("src"), night.getAttribute("src")]).toEqual([
    "/a-day.webp",
    "/a-night.webp",
  ]);
  for (const img of [day, night]) expect(img.getAttribute("loading")).toBe("lazy");
});

it("fetches the other one as the button is reached, never one whose twin is not here", () => {
  const { ks, day, night, load } = page();
  load(day, false);
  warmPictures(ks);
  expect(night.getAttribute("loading")).toBe("lazy");
  load(day, true);
  warmPictures(ks);
  expect(night.getAttribute("loading")).toBe("eager");
  expect(day.getAttribute("loading")).toBe("lazy");
});

it("a late picture shows its twin until it arrives; one already here does not", () => {
  const { ks, night, load } = page();
  ks.dataset.mode = "dark";
  holdPictures(ks);
  expect(night.style.background).toContain("/a-day.webp");
  fireEvent.load(night);
  expect(night.style.background).toBe("");
  load(night, true);
  holdPictures(ks);
  expect(night.style.background).toBe("");
});
