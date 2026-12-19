// @vitest-environment jsdom
// The page's one film (lib/film/stage.ts): the backdrop mounted last shows it, it goes back to the one
// before, it is put away only after no screen has taken it for a while, and it plays the film for the
// page's mode. jsdom plays no video, so the videos' own events are sent by hand.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DISSOLVE_S, FILM, nextClip } from "@/lib/film/clips";

let still = false;

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  still = false;
  document.body.innerHTML = "";
  document.documentElement.removeAttribute("data-kp-mode");
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: still && q.includes("reduced-motion"),
    media: q,
    addEventListener() {},
    removeEventListener() {},
  }));
  HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  HTMLMediaElement.prototype.pause = vi.fn();
  HTMLMediaElement.prototype.load = vi.fn();
});

afterEach(() => {
  // every backdrop leaves, and the film is put away, so it does not answer the next test's page
  for (const leave of leavers.splice(0)) leave();
  vi.advanceTimersByTime(10_000);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function backdrop() {
  const el = document.createElement("div");
  document.body.append(el);
  return el;
}

const stageIn = (host: HTMLElement) => host.querySelector(".kp-film-stage");
const videos = (host: HTMLElement) => Array.from(host.querySelectorAll("video"));

const leavers: (() => void)[] = [];

async function film() {
  const { showFilm } = await import("@/lib/film/stage");
  return (host: HTMLElement) => {
    const leave = showFilm(host);
    leavers.push(leave);
    return leave;
  };
}

describe("the film's clips", () => {
  it("follows the last place with the first, so the film has no end", () => {
    expect(nextClip("day", FILM.day.length - 1)).toBe(0);
    expect(nextClip("night", FILM.night.length - 1)).toBe(0);
    expect(nextClip("day", 0)).toBe(1);
  });

  it("dissolves slowly", () => {
    expect(DISSOLVE_S).toBeGreaterThanOrEqual(5);
  });
});

describe("the page's one film", () => {
  it("starts on the night film in dark mode and the day film in light", async () => {
    const showFilm = await film();
    document.documentElement.setAttribute("data-kp-mode", "dark");
    const host = backdrop();
    showFilm(host);
    vi.advanceTimersByTime(100);
    expect(videos(host)[0].src).toContain("/film/night-desktop-01.mp4");
  });

  it("moves to a backdrop mounted over it, and back when that one leaves", async () => {
    const showFilm = await film();
    const portal = backdrop();
    const quiz = backdrop();
    showFilm(portal);
    const stage = stageIn(portal);
    const leaveQuiz = showFilm(quiz);
    expect(stageIn(quiz)).toBe(stage);
    expect(stageIn(portal)).toBeNull();
    leaveQuiz();
    expect(stageIn(portal)).toBe(stage);
  });

  it("is kept for the next screen, and put away when none takes it", async () => {
    const showFilm = await film();
    const first = backdrop();
    const leave = showFilm(first);
    const stage = stageIn(first);
    leave();
    vi.advanceTimersByTime(1000);
    const next = backdrop();
    const leaveNext = showFilm(next);
    expect(stageIn(next)).toBe(stage);
    leaveNext();
    vi.advanceTimersByTime(10_000);
    expect(stageIn(next)).toBeNull();
    // a screen after that gets a new film
    const later = backdrop();
    showFilm(later);
    expect(stageIn(later)).not.toBe(stage);
  });

  it("marks the backdrop painted once the first frame plays, and lines up the next place", async () => {
    const showFilm = await film();
    const host = backdrop();
    showFilm(host);
    vi.advanceTimersByTime(100);
    const [front, back] = videos(host);
    expect(host.hasAttribute("data-painted")).toBe(false);
    front.dispatchEvent(new Event("playing"));
    expect(host.hasAttribute("data-painted")).toBe(true);
    expect(back.src).toContain("/film/day-desktop-02.mp4");
  });

  it("turns to the other film when the mode changes", async () => {
    const showFilm = await film();
    const host = backdrop();
    showFilm(host);
    vi.advanceTimersByTime(100);
    const [front, back] = videos(host);
    front.dispatchEvent(new Event("playing"));
    document.documentElement.setAttribute("data-kp-mode", "dark");
    await Promise.resolve();
    expect(back.src).toContain("/film/night-desktop-01.mp4");
  });

  it("asks for no video under reduced motion", async () => {
    still = true;
    const showFilm = await film();
    const host = backdrop();
    showFilm(host);
    vi.advanceTimersByTime(100);
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    expect(stageIn(host)?.hasAttribute("data-still")).toBe(true);
  });

  it("keeps the still picture in a browser driven by a test, unless the test asks for the film", async () => {
    vi.stubGlobal("navigator", { webdriver: true });
    const showFilm = await film();
    const host = backdrop();
    showFilm(host);
    vi.advanceTimersByTime(100);
    expect(stageIn(host)).toBeNull();

    vi.stubGlobal("kpFilmInTests", true);
    const asked = backdrop();
    showFilm(asked);
    vi.advanceTimersByTime(100);
    expect(videos(asked)[0].src).toContain("/film/day-desktop-01.mp4");
  });
});
