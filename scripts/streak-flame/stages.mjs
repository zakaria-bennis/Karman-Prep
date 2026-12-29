// The five sizes of the streak's flame. high: how tall it stands beside the words on a wide screen, in page dots.
// r, wide: the fuel's size and shape. coal: the ember in it. decay: how soon the gas burns out, so how short the
// flame is. buoy: how hard hot gas rises. stir: how unsettled the air is.
const base = {
  rate: 200,
  fps: 25,
  warm: 1.4,
  loop: 54,
  seed: 3,
  y0: 32,
  wide: 1.35,
  st: 0.2,
  light: 0.5,
  vort: 6,
  stir: 150,
  push: 40,
  buoy: 1000,
  glow: 1,
  gas: 1,
};
export const STAGES = {
  ember: { ...base, r: 15, coal: 40, y0: 60, gas: 0, decay: 5, fps: 10, loop: 30, high: 24 },
  small: { ...base, r: 22, coal: 18, glow: 1.18, decay: 3.7, high: 38 },
  middle: { ...base, r: 24, coal: 19, glow: 1.18, decay: 3.0, buoy: 900, stir: 130, high: 48 },
  large: { ...base, r: 25, coal: 20, glow: 1.18, decay: 2.6, buoy: 1150, stir: 220, high: 70 },
  roar: {
    ...base,
    r: 28,
    coal: 23,
    glow: 1.18,
    wide: 1.4,
    decay: 2.15,
    buoy: 1700,
    stir: 400,
    high: 86,
  },
};
/** How tall each is drawn, in the picture's own dots (two to a page dot), for the streak's own section on Progress. */
export const BIG = { ember: 150, small: 240, middle: 280, large: 344, roar: 352 };
