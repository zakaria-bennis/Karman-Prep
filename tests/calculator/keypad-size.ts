// The keypad's size, for the specs that measure it (styles/base.css: --kc-key-h, --kc-key-gap,
// --kc-keypad-pad). All in CSS px.

export interface KeypadSize {
  /** A key's height. */
  key: number;
  /** From the top of one row's keys to the top of the next row's. */
  pitch: number;
  /** Between the tray's top edge line and the first row's keys, and under the last row's. */
  space: number;
  /** The whole tray: its 1 px edge, the space twice, four keys and three gaps. */
  tray: number;
}

/** Tablets, desktop, a mouse, and a phone too short for taller keys. */
export const KEYPAD: KeypadSize = { key: 36, pitch: 40, space: 6, tray: 169 };
/**
 * An upright phone (founder, 2026-12-09, measured by him on a 440 x 956 phone): wherever the
 * calculator is at least 575 px tall (phoneKeyHeight in ui/layout/phone-keypad.ts).
 */
export const PHONE_KEYPAD: KeypadSize = { key: 49, pitch: 54, space: 8, tray: 228 };
/** A phone's keypad with keys `key` tall (44 to 49): rows 5 px apart, 8 px above and below. */
export const phoneKeypad = (key: number): KeypadSize => ({
  key,
  pitch: key + 5,
  space: 8,
  tray: 4 * key + 32,
});

export const KEY_HEIGHT = KEYPAD.key;
/** The tray for keys `key` tall at the usual 4 px gaps and padding. */
export const trayHeight = (key: number) => 4 * (key + 4) + 9;
