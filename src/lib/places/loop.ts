/*
 * Moving water for a photographic place (plate.ts): a short film of the water alone that repeats for hours with
 * no seam. The film runs `seconds` plus at least a second more of the same motion. Near its end a second player
 * starts at the matching moment and takes over while both show the same thing, so nothing is ever caught
 * rewinding (Safari pauses on `loop`). Until it plays, and wherever a browser refuses to play it, the still shows.
 * A player counts as playing only once its picture has reached the texture: its clock runs a moment before that,
 * and an empty texture draws the water black.
 */
import { LinearFilter, NoColorSpace, VideoTexture, type Texture } from "three";

const OVERLAP = 0.8; // seconds both players run

export class WaterLoop {
  /** The two players' pictures. */
  readonly maps: [Texture, Texture];
  /** How much of the second player shows, 0 to 1. */
  mix = 0;
  /** 0 until the first real picture, then 1. */
  shown = 0;
  private players: [HTMLVideoElement, HTMLVideoElement];
  private lead: 0 | 1 = 0;
  private asked = false;
  /** What each texture's version was when its player last started: past it, a new picture has come. */
  private since: [number, number] = [0, 0];

  constructor(
    private src: string,
    private seconds: number
  ) {
    const player = () => {
      const v = document.createElement("video");
      v.muted = v.playsInline = true;
      v.preload = "auto";
      v.crossOrigin = "anonymous";
      return v;
    };
    this.players = [player(), player()];
    const map = (v: HTMLVideoElement): Texture => {
      const t = new VideoTexture(v);
      t.colorSpace = NoColorSpace;
      t.flipY = false;
      t.generateMipmaps = false;
      t.minFilter = t.magFilter = LinearFilter;
      return t;
    };
    this.maps = [map(this.players[0]), map(this.players[1])];
  }

  private fresh(i: 0 | 1): boolean {
    return this.players[i].readyState >= 2 && this.maps[i].version > this.since[i];
  }

  /** Called for every picture drawn. `on` is false while this light is not showing at all. */
  tick(on: boolean): void {
    const a = this.players[this.lead];
    const other = this.lead ? 0 : 1;
    const b = this.players[other];
    if (!on) {
      this.players.forEach((v) => !v.paused && v.pause());
      this.asked = false;
      return;
    }
    // asked for only once this light shows: day and night have a film each, and most visits see one of them
    if (!a.src) this.players.forEach((v) => (v.src = this.src));
    if (a.paused && !this.asked) {
      this.asked = true;
      a.play().catch(() => {}); // refused (a phone saving power): the still stays
    }
    if (a.currentTime > 0 && this.fresh(this.lead)) this.shown = 1;
    const past = a.currentTime - this.seconds;
    let second = 0;
    if (past >= 0) {
      if (b.paused && b.readyState >= 2) {
        this.since[other] = this.maps[other].version;
        b.currentTime = past;
        b.play().catch(() => {});
      }
      const ready = !b.paused && !b.seeking && this.fresh(other);
      second = ready ? Math.min(1, past / OVERLAP) : 0;
      if (second === 1) {
        a.pause();
        a.currentTime = 0;
        this.lead = other;
        second = 0;
      }
    }
    this.mix = this.lead ? 1 - second : second;
  }

  dispose(): void {
    this.maps.forEach((t) => t.dispose());
    this.players.forEach((v) => {
      v.pause();
      v.removeAttribute("src");
      v.load();
    });
  }
}
