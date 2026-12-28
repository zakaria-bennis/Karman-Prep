// @vitest-environment jsdom
// Talking in the ask bar, with a made-up microphone: tap, speak, tap; what was heard and the reply are
// shown, the reply is played, and Escape sends nothing.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AskBar } from "./AskBar";
import { AskBarOn, useAskAbout, type AskHost } from "./ask-state";

const stopped = vi.fn();
const played = vi.fn();
let allowed = true;
class Recorder {
  state = "inactive";
  mimeType = "audio/mp4";
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["sound"]) });
    queueMicrotask(() => this.onstop?.());
  }
}
const sound = { duration: 1, getChannelData: () => new Float32Array(16_000) };
const node = () => ({
  connect: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
  onended: null,
  buffer: null,
});
class Context {
  destination = {};
  resume = async () => {};
  close = async () => {};
  createAnalyser = () => ({ fftSize: 0, getByteTimeDomainData: vi.fn() });
  createMediaStreamSource = node;
  createBufferSource = () => ({ ...node(), start: played });
  decodeAudioData = async () => sound;
}
class Offline extends Context {
  createBufferSource = node as never;
  startRendering = async () => sound;
}
const fetched = vi.fn(async () => new Response("mp3"));

beforeEach(() => {
  allowed = true;
  vi.stubGlobal("MediaRecorder", Recorder);
  vi.stubGlobal("AudioContext", Context);
  vi.stubGlobal("OfflineAudioContext", Offline);
  vi.stubGlobal("fetch", fetched);
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: async () => {
        if (!allowed) throw new Error("NotAllowedError");
        return { getTracks: () => [{ stop: stopped }] };
      },
    },
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const host = vi.fn<AskHost>(async () => ({
  ok: true,
  heard: "Why is it the radius?",
  reply: "Half of twelve.",
  left: 5,
  say: "turn-1",
}));
function Bar() {
  const about = useAskAbout("q", host);
  return about ? <AskBar about={about} missed /> : null;
}
const show = (voice = true) =>
  render(
    <AskBarOn on voice={voice}>
      <Bar />
    </AskBarOn>
  );
const press = (name: string) =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
    await new Promise((done) => setTimeout(done, 30));
  });

describe("talking", () => {
  it("sends the recording, shows both sides, and plays the reply", async () => {
    show();
    await press("Ask out loud");
    expect(screen.getByRole("button", { name: "Send" })).toHaveFocus();
    await press("Send");
    const said = host.mock.calls[0][1];
    expect("sound" in said && said.sound.length).toBe(44 + 32_000);
    expect(screen.getByRole("log").textContent).toMatch(/Why is it the radius\?.*Half of twelve\./);
    expect(stopped).toHaveBeenCalled();
    expect(played).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Stop Karman talking" })).toBeInTheDocument();
  });

  it("says so when the recording could not be used, and when the AI rests", async () => {
    show();
    vi.stubGlobal("OfflineAudioContext", class {});
    await press("Ask out loud");
    await press("Send");
    expect(host).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toMatch(/didn.t catch that/);
    vi.stubGlobal("OfflineAudioContext", Offline);
    host.mockResolvedValueOnce({ ok: false, why: "off" });
    await press("Ask out loud");
    await press("Send");
    expect(screen.getByRole("alert").textContent).toMatch(/can.t answer right now/);
  });

  it("keeps typed words that got no answer, and says whether trying again helps", async () => {
    show();
    const type = () => {
      fireEvent.change(screen.getByRole("textbox"), { target: { value: "Why 6?" } });
      return press("Ask");
    };
    host.mockResolvedValueOnce({ ok: false, why: "off" });
    await type();
    expect(screen.getByRole("alert").textContent).toMatch(/Try again later/);
    expect(screen.getByRole("textbox")).toHaveValue("Why 6?");
    host.mockRejectedValueOnce(new Error("offline"));
    await type();
    expect(screen.getByRole("alert").textContent).toMatch(/did not go through/);
  });

  it("sends nothing on Escape, and closes the microphone", async () => {
    show();
    await press("Ask out loud");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Ask out loud" })).toBeInTheDocument();
    expect(stopped).toHaveBeenCalled();
    expect(host).not.toHaveBeenCalled();
  });

  it("fetches no sound for a student who has turned the page", async () => {
    let answer: (r: Awaited<ReturnType<AskHost>>) => void = () => {};
    host.mockImplementationOnce(() => new Promise((done) => (answer = done)));
    const page = show();
    await press("Ask out loud");
    await press("Send");
    page.unmount();
    await act(async () => {
      answer({ ok: true, heard: "a", reply: "b", left: 1, say: "turn-1" });
      await new Promise((done) => setTimeout(done, 30));
    });
    expect(fetched).not.toHaveBeenCalled();
  });

  it("says how to be heard when the microphone is refused, and that the month's time is used", async () => {
    allowed = false;
    show();
    await press("Ask out loud");
    expect(screen.getByRole("alert")).toHaveTextContent("Allow the microphone");
    allowed = true;
    host.mockResolvedValueOnce({ ok: false, why: "minutes" });
    await press("Ask out loud");
    await press("Send");
    expect(screen.getByRole("alert")).toHaveTextContent("You can still type");
    expect(screen.queryByRole("button", { name: "Ask out loud" })).toBeNull();
  });

  it("shows no microphone to a student whose plan has none", () => {
    show(false);
    expect(screen.queryByRole("button", { name: "Ask out loud" })).toBeNull();
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });
});
