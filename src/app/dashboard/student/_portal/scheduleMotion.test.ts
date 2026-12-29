// @vitest-environment jsdom
import gsap from "gsap";
import { afterEach, expect, it, vi } from "vitest";
import { confetti } from "./scheduleMotion";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

it("puts all its confetti on the page before any piece is measured and moved", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const host = document.body.appendChild(document.createElement("div"));
  const onPage: number[] = [];
  const real = gsap.timeline.bind(gsap);
  vi.spyOn(gsap, "timeline").mockImplementation((vars) => {
    onPage.push(host.children.length);
    return real(vars);
  });
  const clear = confetti(host, 12);
  expect(onPage).toEqual(Array(12).fill(12));
  clear?.();
  expect(host.children).toHaveLength(0);
});
