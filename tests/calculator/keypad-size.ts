// The keypad's size, for the specs that measure it (styles/base.css: --kc-key-h).

/** A key's height on a tablet or desktop. */
export const KEY_HEIGHT = 36;
/**
 * A key's height on a phone: a touch calculator under 450 px wide or under 495 px tall
 * (.kc-app[data-compact-touch="true"]). The founder's number goes here, with the one-line
 * override in styles/base.css.
 */
export const PHONE_KEY_HEIGHT = 36;
/** The tray: four rows of a key and its 4 px of margin, 8 px of padding and a 1 px edge. */
export const trayHeight = (key: number) => 4 * (key + 4) + 9;
