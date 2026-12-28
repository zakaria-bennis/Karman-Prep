// @vitest-environment jsdom
// The film on a skill's page: one large play button, full screen on a computer and in an iPhone's own
// player, its place kept through both and through a new pass.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const askUpgrade = vi.hoisted(() => vi.fn());
vi.mock("../upgradeStore", () => ({ askUpgrade }));
vi.mock("../practice", () => ({ Lock: () => null }));

import { LessonFilm } from "./LessonFilm";

const watch = { video: "/film.mp4", captions: "/film.vtt" };
const ask = vi.fn(async () => {});
const onSeen = vi.fn();
const film = (over = {}) => ({
  seconds: 398,
  open: { still: "/s.jpg", watch },
  failed: false,
  ask,
  ...over,
});
const show = (over = {}) =>
  render(<LessonFilm film={film(over)} name="Percentages" main onSeen={onSeen} />);
const video = () => document.querySelector("video")!;
const play = () => fireEvent.click(screen.getByRole("button", { name: "Play the video lesson" }));

let touch = false;
let paused = true;
beforeEach(() => {
  touch = false;
  paused = true;
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: q.includes("coarse") && touch,
    addEventListener() {},
    removeEventListener() {},
  }));
  const proto = HTMLMediaElement.prototype;
  vi.spyOn(proto, "play").mockImplementation(async function (this: HTMLMediaElement) {
    paused = false;
    fireEvent.play(this);
  });
  vi.spyOn(proto, "pause").mockImplementation(function (this: HTMLMediaElement) {
    paused = true;
    fireEvent.pause(this);
  });
  vi.spyOn(proto, "load").mockImplementation(() => {});
  vi.spyOn(proto, "paused", "get").mockImplementation(() => paused);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  ask.mockClear();
  askUpgrade.mockClear();
});

describe("LessonFilm", () => {
  it("starts from its one large button, then shows its controls, and pauses", () => {
    show();
    expect(screen.getByText("6:38")).toBeTruthy();
    expect(screen.queryByRole("slider")).toBeNull();
    play();
    expect(screen.queryByRole("button", { name: "Play the video lesson" })).toBeNull();
    expect(screen.getByRole("slider")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
  });

  it("says it comes with Pro on a plan without films, in place of a play button", () => {
    show({ open: { still: "/s.jpg", watch: null } });
    expect(screen.queryByRole("button", { name: /^Play/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Full screen" })).toBeNull();
    expect(screen.getByText("Comes with Pro")).toBeTruthy();
    expect(video().getAttribute("src")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "This video lesson comes with Pro" }));
    expect(askUpgrade).toHaveBeenCalledWith("video");
  });

  it("goes back to its still when the plan ends while it plays", () => {
    const { rerender } = show();
    play();
    expect(screen.getByRole("slider")).toBeTruthy();
    const open = { still: "/s.jpg", watch: null };
    rerender(<LessonFilm film={film({ open })} name="Percentages" main={false} onSeen={onSeen} />);
    expect(screen.queryByRole("slider")).toBeNull();
    expect(video().getAttribute("src")).toBeNull();
    expect(screen.getByText("Comes with Pro")).toBeTruthy();
  });

  it("fills a computer's screen with the picture and its controls", () => {
    const full = vi.fn(async () => {});
    HTMLElement.prototype.requestFullscreen = full;
    show();
    fireEvent.click(screen.getByRole("button", { name: "Full screen" }));
    expect(paused).toBe(false);
    expect(full.mock.contexts[0]).toBe(video().parentElement!.parentElement);
  });

  it("uses an iPhone's own player, with its captions, and plays on after it", () => {
    vi.useFakeTimers();
    touch = true;
    show();
    const enter = vi.fn();
    Object.assign(video(), { webkitEnterFullscreen: enter });
    const track = { mode: "", addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(video(), "textTracks", {
      value: Object.assign([track], { addEventListener() {}, removeEventListener() {} }),
    });
    fireEvent.click(screen.getByRole("button", { name: "Full screen" }));
    // it may only open once the film is under way
    fireEvent.loadedMetadata(video());
    expect(enter).not.toHaveBeenCalled();
    fireEvent.timeUpdate(video());
    expect(enter).toHaveBeenCalledTimes(1);
    fireEvent(video(), new Event("webkitbeginfullscreen"));
    expect(track.mode).toBe("showing");
    video().pause(); // Safari pauses as it closes
    fireEvent(video(), new Event("webkitendfullscreen"));
    expect(track.mode).toBe("hidden");
    act(() => void vi.advanceTimersByTime(400));
    expect(paused).toBe(false);
    act(() => video().pause()); // and pauses once more, half a second later
    expect(paused).toBe(false);
    // the student's own Pause is left alone
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(paused).toBe(true);
  });

  it("keeps the captions out of the picture when Safari turns them on by itself", () => {
    touch = true;
    const track = { mode: "", addEventListener() {}, removeEventListener() {} };
    const heard: (() => void)[] = [];
    const tracks = Object.assign([track], {
      addEventListener: (_: string, f: () => void) => heard.push(f),
      removeEventListener: (_: string, f: () => void) => heard.splice(heard.indexOf(f), 1),
    });
    vi.spyOn(HTMLMediaElement.prototype, "textTracks", "get").mockReturnValue(
      tracks as unknown as TextTrackList
    );
    const changes = () => act(() => [...heard].forEach((f) => f()));
    show();
    play();
    expect(track.mode).toBe("hidden");
    track.mode = "showing";
    changes();
    expect(track.mode).toBe("hidden");
    // the phone's own player takes them along: they stay on while it opens, and in it
    Object.assign(video(), { webkitEnterFullscreen: vi.fn() });
    fireEvent.click(screen.getByRole("button", { name: "Full screen" }));
    fireEvent.timeUpdate(video());
    changes();
    expect(track.mode).toBe("showing");
    fireEvent(video(), new Event("webkitbeginfullscreen"));
    changes();
    expect(track.mode).toBe("showing");
    fireEvent(video(), new Event("webkitendfullscreen"));
    expect(track.mode).toBe("hidden");
    expect(heard).toHaveLength(1);
  });

  it("lies over the page while it plays on a phone turned sideways, until it is closed", () => {
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: q.includes("landscape"),
      addEventListener() {},
      removeEventListener() {},
    }));
    const lift = vi.fn();
    const lower = vi.fn();
    Object.assign(HTMLElement.prototype, { showPopover: lift, hidePopover: lower });
    Element.prototype.scrollIntoView = () => {};
    show();
    expect(lift).not.toHaveBeenCalled();
    play();
    expect(lift).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Back to the page" }));
    expect(lower).toHaveBeenCalledTimes(1);
    expect(paused).toBe(false);
  });

  it("asks for a new pass once when the film stops, and goes on from the same place", () => {
    const { rerender } = show();
    play();
    video().currentTime = 200;
    fireEvent.error(video());
    expect(ask).toHaveBeenCalledTimes(1);
    const fresh = { still: "/s.jpg", watch: { ...watch, video: "/new.mp4" } };
    video().currentTime = 0;
    rerender(<LessonFilm film={film({ open: fresh })} name="Percentages" main onSeen={onSeen} />);
    fireEvent.loadedMetadata(video());
    expect(video().currentTime).toBe(200);
    fireEvent.error(video());
    expect(ask).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert").textContent).toContain("didn’t load");
  });

  it("stops when the student presses anything else, and waits for their own press to go on", () => {
    show();
    const other = document.body.appendChild(document.createElement("button"));
    other.addEventListener("click", (e) => e.stopPropagation());
    play();
    expect(paused).toBe(false);
    fireEvent.click(document.body); // the page itself is not another thing
    expect(paused).toBe(false);
    fireEvent.click(other);
    expect(paused).toBe(true);
    fireEvent.loadedMetadata(video());
    expect(paused).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(paused).toBe(false);
    other.remove();
  });

  it("stops on Back, and when its page goes away", () => {
    const { unmount } = show();
    play();
    fireEvent.popState(window);
    expect(paused).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(paused).toBe(false);
    unmount();
    expect(paused).toBe(true);
  });

  it("stays stopped when it is left just after the iPhone's own player closed", () => {
    vi.useFakeTimers();
    show();
    play();
    fireEvent(video(), new Event("webkitbeginfullscreen"));
    fireEvent(video(), new Event("webkitendfullscreen"));
    fireEvent.popState(window);
    act(() => void vi.advanceTimersByTime(3000));
    expect(paused).toBe(true);
  });

  it("opens the iPhone's own player again for a student who has come back to it", () => {
    touch = true;
    const enter = vi.fn();
    show();
    Object.assign(video(), { webkitEnterFullscreen: enter });
    play();
    video().currentTime = 35;
    fireEvent.timeUpdate(video());
    fireEvent.popState(window);
    fireEvent.click(screen.getByRole("button", { name: "Full screen" }));
    expect(enter).toHaveBeenCalledTimes(1);
  });

  it("does not begin again when a new pass comes after the student has left", () => {
    const { rerender } = show();
    play();
    video().currentTime = 200;
    fireEvent.error(video());
    fireEvent.popState(window);
    const fresh = { still: "/s.jpg", watch: { ...watch, video: "/new.mp4" } };
    rerender(<LessonFilm film={film({ open: fresh })} name="Percentages" main onSeen={onSeen} />);
    fireEvent.loadedMetadata(video());
    expect(video().currentTime).toBe(200);
    expect(paused).toBe(true);
  });

  it("offers itself again at the end", () => {
    show();
    play();
    fireEvent.ended(video());
    expect(onSeen).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Play the video lesson again" })).toBeTruthy();
  });
});
