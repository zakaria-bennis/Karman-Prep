/** What every state's scene can do (florida/scene.ts). When it draws, and how sharply, is engine.ts. */
export interface StateMoment {
  /** Seconds, for everything that drifts. */
  time: number;
  /** How far down the page, 0 to 1, up to its last part. */
  p: number;
  /** 0 until the page's last part comes in; 1 once the scene has given way to Karman's valley. */
  rise: number;
  /** 0 by night (dark mode), 1 by day. */
  day: number;
  /** Where the pointer leans the view, -1 to 1 each way. */
  lean: [number, number];
}

export interface StateScene {
  size(width: number, height: number): void;
  draw(moment: StateMoment): void;
  /** Waits for the graphics card, to time a picture. */
  finish(): void;
  dispose(): void;
}
