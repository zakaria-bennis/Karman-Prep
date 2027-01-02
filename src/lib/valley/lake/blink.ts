/*
 * When Karman blinks over the lake. Coming to rest he finishes the blink he is in and begins no other, so he is never
 * left with his eyes shut (founder, 2027-01-01); moving again, he looks at you a while before the next.
 */

/** Seconds his eyes are shut, and the least between two blinks. */
const SHUT = 0.13;
const GAP = 1.6;

export class Blink {
  private next = 2.4;

  /** `calm` is above 0 while everything comes to rest. Says whether his eyes are shut. */
  step(dt: number, calm: number): boolean {
    this.next -= dt;
    const shut = this.next >= 0 && this.next < SHUT;
    if (this.next < 0) this.next = GAP + Math.random() * 3.6;
    else if (calm && !shut) this.next = Math.max(this.next, GAP);
    return shut;
  }

  /** Held still: his eyes are open, and the next blink is a while away. */
  rest() {
    this.next = GAP;
  }
}
