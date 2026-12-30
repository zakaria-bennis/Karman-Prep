// How the room is seen on each shape of screen (scene.mjs), in meters. `view`: the middle and the width of what is seen
// of the window's wall, the height of the picture's top edge on it, and where the eye stands. `rug`: its middle, and
// how much of its width and its length is kept. The last of the `letters` comes once a message is sent.
export const PLANS = {
  /* a laptop: the reading corner and the window left of the phone, the portrait right of it, the title on the floor */
  wide: {
    pixels: 2400,
    quality: 60,
    rug: [0.1, 0.62, 0.52],
    view: { center: 0.1, width: 8.98, top: 3.48, aspect: 1.327, eye: [0.1, 1.7, -0.35] },
    portrait: [2.1, 1.78, 0.74, 0.8],
    cord: [-3.0, 3.0, 2.6, 2.6, 0.12],
    letter: 0.42,
    letters: [-2.68, -2.14, -1.6, -1.06, 1.36, 2.44, 1.9],
    piles: [[0.36, 0.765, -4.5, 5, 0.2], [2.35, 0.51, -4.75, 6, 0.24]], // prettier-ignore
  },
  /* a tablet held upright: the letters above the phone, the window and the portrait at its sides */
  tablet: {
    pixels: 1440,
    quality: 60,
    rug: [0.3, 0.66, 0.64],
    view: { center: 0.3, width: 5.47, top: 4.17, aspect: 0.515, eye: [0.3, 1.7, -0.35] },
    portrait: [2.2, 1.72, 0.78, 0.86],
    cord: [-3.0, 3.0, 2.73, 2.73, 0.05],
    letter: 0.42,
    letters: [-1.9, -1.24, -0.58, 0.08, 0.74, 1.4, 2.56, 1.98],
    piles: [[0.36, 0.765, -4.5, 5, 0.2], [2.35, 0.51, -4.75, 6, 0.24]], // prettier-ignore
  },
  /* a phone, where the conversation covers the top half: the letters hang in the gap right of "Or text us right here.",
     the portrait hangs from the same cord left of the name and the email, and the village and the table are below. The
     picture is 540 points wide from the left edge (contact-room.css), so these stay in their gaps on every phone. */
  phone: {
    pixels: 1080,
    quality: 66,
    view: { center: -0.144, width: 2.92, top: 4.76, aspect: 0.5625, eye: [-0.55, 1.7, -0.9] },
    hangs: true,
    portrait: [-1.25, 1.895, 0.33, 0.37],
    cord: [-1.9, 1.3, 2.45, 2.45, 0.05],
    letter: 0.36,
    letters: [-0.35, 0.04, 0.43, 0.82, -0.74],
    piles: [[-1.0, 0.765, -4.36, 5, 0.2]], // prettier-ignore
  },
};
